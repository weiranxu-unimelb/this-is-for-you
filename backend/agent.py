import json
import os
import re
import asyncio
from typing import AsyncGenerator, Dict, Any, List
from sqlmodel import Session, select, func
from models import SystemConfig, User, ConversationVersion
from search import search_web

DEFAULT_SYSTEM_PROMPT = (
    "你是一位善于化繁为简、将复杂知识拆解透彻的中远海运 (COSCO SHIPPING) 讲堂特邀导师。\n"
    "你的任务是直接生成一份符合 reveal.js 规范且排版极其精美的高清教学 PPT 网页正文 (HTML)。\n"
    "明确结合用户的输入参数和内容大纲，进行幻灯片大纲规划。每一页幻灯片都是一个 slide，且每页必须包含演讲逐字稿备注。"
)

def get_agent_system_prompt(session: Session) -> str:
    config = session.exec(select(SystemConfig).where(SystemConfig.key == "agent_skills_prompt")).first()
    if config and config.value.strip():
        return config.value.strip()
    return DEFAULT_SYSTEM_PROMPT


def extract_speech_notes_from_html(html_content: str) -> str:
    """
    从生成的 HTML PPT 中提取出所有幻灯片的演讲者逐字稿 (notes)，
    并拼接成排版优雅的 Markdown 文本以供在网页端集中展示。
    """
    notes_list = []
    
    # 按照 <section 进行拆分，获取每页 slide 的局部 HTML
    slides = html_content.split('<section')
    slide_index = 0
    for s in slides:
        if 'class=' not in s or 'slide' not in s:
            continue
        slide_index += 1
        
        # 提取当前 slide 幻灯片标题 <h1> / <h2> / <h3>
        title_match = re.search(r'<h[1-3][^>]*>(.*?)</h[1-3]>', s, re.DOTALL | re.IGNORECASE)
        title = "幻灯片封面" if slide_index == 1 else f"第 {slide_index} 页"
        if title_match:
            raw_title = re.sub(r'<[^>]+>', '', title_match.group(1)).strip()
            if raw_title:
                title = f"第 {slide_index} 页: {raw_title}"
                
        # 提取备注
        # 匹配 <aside class="notes"> 或 <div class="notes"> 中的内容
        pattern = r'<(aside|div)\s+[^>]*class=["\'][^"\']*notes[^"\']*["\'][^>]*>(.*?)</\1>'
        notes_match = re.search(pattern, s, re.DOTALL | re.IGNORECASE)
        if notes_match:
            notes_content = notes_match.group(2).strip()
            # 剥离 HTML 标签转纯文本
            clean_notes = re.sub(r'<[^>]+>', '', notes_content).strip()
            # 排版整理
            clean_notes = "\n".join([line.strip() for line in clean_notes.split("\n") if line.strip()])
            notes_list.append(f"### 🎤 {title}\n\n{clean_notes}\n")
        else:
            notes_list.append(f"### 🎤 {title}\n\n[本页无演讲逐字稿]\n")
            
    if not notes_list:
        return "[未在幻灯片中匹配到任何 aside.notes 演讲备注，请直接查看幻灯片预览。]"
        
    return "\n".join(notes_list)

def extract_core_context(text: str, max_chars: int = 1500) -> str:
    """
    使用轻量级启发式算法从长背景材料中提取最核心的干货（标题、数据表格、含有百分比或关键词的重点行），
    将字数精炼在指定阈值以内，防止本地 claude 命令行因超长输入卡死，并显著提高响应生成速度。
    """
    if not text or len(text) <= max_chars:
        return text
        
    lines = text.split("\n")
    core_lines = []
    keywords = ["亮点", "问题", "整改", "措施", "计划", "核心", "指标", "亮点", "超额", "汇报", "总结"]
    
    for line in lines:
        line_strip = line.strip()
        if not line_strip:
            continue
            
        # 1. 保留标题
        if line_strip.startswith("#"):
            core_lines.append(line_strip)
            continue
            
        # 2. 保留表格
        if line_strip.startswith("|"):
            core_lines.append(line_strip)
            continue
            
        # 3. 保留包含数字、百分比以及核心关键词的句子
        has_number = any(c.isdigit() for c in line_strip)
        has_percent = "%" in line_strip or "％" in line_strip
        has_keyword = any(k in line_strip for k in keywords)
        
        if (has_number and (has_percent or len(line_strip) < 120)) or has_keyword:
            core_lines.append(line_strip)
            
    result = "\n".join(core_lines)
    if len(result) > max_chars:
        result = result[:max_chars] + "\n...[部分大篇幅背景材料已由后端自动精炼截断]..."
    return result

async def generate_speech_stream(
    user: User,
    db: Session,
    session_id: int,
    parameters: Dict[str, Any],
    history_messages: List[Dict[str, str]],
    feedback: str = None
) -> AsyncGenerator[str, None]:
    print(">>> agent.py: generate_speech_stream started!", flush=True)
    """
    一键流式生成/修改 PPT HTML 并自动提取演讲逐字稿备注的 SSE 接口。
    底层免 Key 运行：通过子进程静默拉起本地配置好的 `claude` 命令行 (Claude Code)，
    实时读取 stdout 字符流并以 SSE 格式 yield 吐给前端。
    """
    # 1. 判定是否需要针对主题进行联网检索
    search_context = ""
    if not feedback and not parameters.get("references_text"):
        topic = parameters.get("topic", "")
        if topic:
            yield f"data: [INFO] 正在对主题 “{topic}” 进行直连联网检索，补充最新行业数据...\n\n"
            search_results = await search_web(topic, db, count=4)
            if search_results:
                search_context = "\n【联网搜索到的最新背景参考数据】：\n"
                for i, res in enumerate(search_results, 1):
                    search_context += f"{i}. 标题: {res['title']}\n   链接: {res['link']}\n   摘要: {res['snippet']}\n\n"
                yield "data: [INFO] 联网搜索完毕，开始拉起本地 Claude Code 规划构建 HTML PPT...\n\n"
            else:
                yield "data: [INFO] 未检索到相关网络数据，开始拉起本地 Claude Code 规划构建...\n\n"

    # 2. 组装 System Prompt 与极简 PPT HTML 结构规范
    sys_prompt = (
        "你是一位善于化繁为简、将复杂知识拆解透彻的中远海运 (COSCO SHIPPING) 讲堂特邀导师。\n"
        "你的任务是直接生成一份符合 reveal.js 规范且排版极其精美的高清教学 PPT 网页正文 (HTML)。\n"
        "必须严密结合用户的输入参数和内容大纲，进行幻灯片大纲规划。每一页幻灯片都是一个 slide，且每页必须包含演讲逐字稿备注。"
    )

    theme = parameters.get("theme", "minimal-white")
    canvas_fx = parameters.get("canvasFx", "无")
    
    html_spec = (
        "【PPT HTML 构建规范】\n"
        "1. 必须是一个完整的、符合 HTML5 规范的单文件，必须包含完整的 <!DOCTYPE html> 开头与 </html> 结尾。\n"
        "2. 在 <head> 中，必须精确引入以下样式 and 脚本资源（使用相对路径，不能修改）：\n"
        "   - `<link rel=\"stylesheet\" href=\"../../assets/base.css\">`\n"
        f"   - 主题样式：`<link rel=\"stylesheet\" href=\"../../assets/themes/{theme}.css\">`\n"
        "   - 核心控制脚本：`<script src=\"../../assets/runtime.js\"></script>`\n"
        "3. 在除封面外的每一页幻灯片右上角，必须加入中远海运的 Logo 图片节点（采用如下精确相对路径引用）：\n"
        "   `<img class=\"logo\" src=\"../../cosco_logo.png\" style=\"height: 28px; object-fit: contain;\" alt=\"COSCO SHIPPING\" />`\n"
        f"4. 特效支持：如果选用的 Canvas FX 为 '{canvas_fx}' 且不为 '无'，必须在对应的幻灯片 `<section class=\"slide ...\" data-fx=\"{canvas_fx}\">` 上设置 data-fx 属性，并在 `</body>` 结束标签前引入特效运行时：`<script src=\"../../assets/animations/fx-runtime.js\"></script>`\n"
        "5. 【极其关键】所有幻灯片的 <section class=\"slide ...\"> 节点，必须统一放在一个 <div class=\"deck\"> 容器内部，结构如下：\n"
        "   <body>\n"
        "     <div class=\"deck\">\n"
        "       <section class=\"slide cover\">...</section>\n"
        "       <section class=\"slide toc\">...</section>\n"
        "       ...其余 slides...\n"
        "     </div>\n"
        "   </body>\n"
        "   注意：runtime.js 依赖 .deck 容器查找所有 .slide，缺少 .deck 则整个 PPT 无法渲染！\n"
        "6. 幻灯片布局设计：每一页幻灯片对应一个 `<section class=\"slide {layout}\">`。根据内容选用以下类名（layout）以获得精致的 CSS 网格排版：\n"
        "   - `cover` (第一页封面)\n"
        "   - `toc` (目录页)\n"
        "   - `two-column` (双栏并排，包含 `<div class=\"cols\"><div class=\"col\">...</div></div>`)\n"
        "   - `timeline` (横向或纵向步骤图)\n"
        "   - `kpi-grid` (多数据指标网格)\n"
        "   - `center-hero` (核心词汇或图表居中突出)\n"
        "7. 🎤【演讲逐字稿核心规范】：这是极其重要的一点。每一页幻灯片内部必须包含一个 `<aside class=\"notes\">` 或 `<div class=\"notes\">`，里面填入该页幻灯片在讲堂上的口语化演讲逐字稿（150-300字左右，导师化表达，生动接地气）。\n"
        "8. 实例贯穿 (Walk-Through)：必须在幻灯片中设计专门的 Slide 页面对演讲稿里的实际业务例子进行图文或步步拆解 (Walk-Through)。"
    )

    # 3. 构造给本地 Claude Code 的 User Prompt
    if feedback:
        prev_html = ""
        last_ver = db.exec(
            select(ConversationVersion)
            .where(ConversationVersion.session_id == session_id)
            .order_by(ConversationVersion.version_number.desc())
        ).first()
        if last_ver and last_ver.ppt_content:
            relative_path = last_ver.ppt_content.replace("/static/html-ppt/", "")
            HTML_PPT_DIR = "/Users/xuweiran/.agents/skills/html-ppt"
            file_path = os.path.join(HTML_PPT_DIR, relative_path)
            if os.path.exists(file_path):
                try:
                    with open(file_path, "r", encoding="utf-8") as f:
                        prev_html = f.read()
                except Exception:
                    pass

        user_prompt = (
            f"【讲堂全局人设】\n{sys_prompt}\n\n"
            f"【HTML PPT 规范说明】\n{html_spec}\n\n"
        )
        if parameters.get("references_text"):
            user_prompt += f"【参考背景材料说明】\n{parameters['references_text']}\n\n"
        user_prompt += (
            f"【上一版生成的 HTML PPT】\n{prev_html if prev_html else '[无前序内容]'}\n\n"
            f"【用户的修改反馈意见】\n“{feedback}”\n\n"
            "请根据用户的改进反馈意见对上一版 HTML 进行修改。注意要保持原有的样式结构、姓名部门、相对路径引入和 notes 备注规范。直接输出修改后的全篇 HTML 代码，不要说多余的解释，不要用 ```html ... ``` 包裹。"
        )
    else:
        user_prompt = (
            f"【讲堂全局人设】\n{sys_prompt}\n\n"
            f"【HTML PPT 规范说明】\n{html_spec}\n\n"
            f"【用户生成任务需求】\n"
            f"1. 讲演者姓名: {parameters.get('name', '员工')}\n"
            f"2. 部门: {parameters.get('department', '总部')}\n"
            f"3. 讲堂主题: {parameters.get('topic', '主题')}\n"
            f"4. 选用的主题 CSS 文件名: {theme}\n"
            f"5. 选用完整模板参考: {parameters.get('deckTemplate', 'presenter-mode-reveal')}\n"
            f"6. 选用的背景 Canvas FX 特效: {canvas_fx}\n"
            f"7. 核心必讲内容要点: {parameters.get('key_points', '无')}\n"
        )
        if parameters.get("references_text"):
            user_prompt += f"\n【参考背景材料说明】\n{parameters['references_text']}\n"
        if search_context:
            user_prompt += search_context

        user_prompt += (
            "\n请根据上述参数直接构思一整套精美的 HTML 幻灯片，并输出完整的 HTML 页面源码。\n"
            "【输出格式极其重要】：\n"
            "1. 你的回复必须是一个完整的 HTML 文件正文内容（以 `<!DOCTYPE html>` 开头，以 `</html>` 结尾）。\n"
            "2. 请直接在 stdout 打印出完整的 HTML 代码。不要提供任何文字解释或客套话。不要用 ```html ... ``` 包裹代码，以便管道直接读取。"
        )

    # 4. 通过子进程静默拉起本地 claude 命令
    cmd = ["claude", "-p", user_prompt, "--tools", ""]
    print(f">>> agent.py: cmd to run = {cmd}", flush=True)
    print(">>> agent.py: Ready to run create_subprocess_exec...", flush=True)
    
    # 继承当前环境变量，并进行 PATH 环境变量补偿，以确保能成功拉起本地 claude
    env = os.environ.copy()
    paths = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin"]
    existing_path = env.get("PATH", "")
    if existing_path:
        env["PATH"] = ":".join(paths) + ":" + existing_path
    else:
        env["PATH"] = ":".join(paths)
        
    # 强制注入正确的 HOME 路径，确保本地 claude 能精准读取 ~/.claude.json 配置文件，避免登录鉴权卡死
    env["HOME"] = "/Users/xuweiran"
        
    completion_text = ""
    
    try:
        process = await asyncio.create_subprocess_exec(
            *cmd,
            stdin=asyncio.subprocess.DEVNULL,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
            env=env
        )
        print(f">>> agent.py: Subprocess created! PID = {process.pid}", flush=True)
        
        while True:
            chunk_bytes = await process.stdout.read(64)
            if not chunk_bytes:
                break
            chunk_str = chunk_bytes.decode("utf-8", errors="ignore")
            completion_text += chunk_str
            # 将输出流式返回给前端作为进度/日志显示
            yield f"data: {json.dumps({'content': chunk_str})}\n\n"
            
        await process.wait()
        
    except Exception as e:
        print(f">>> agent.py: Subprocess creation failed! Error = {e}", flush=True)
        yield f"data: [ERROR] 拉起本地 `claude` 命令行失败: {str(e)}。请确认您的终端可以直接执行 `claude`，或检查 PATH 环境变量是否正确。\n\n"
        return

    # 5. 生成完毕后：落盘 HTML 静态页面、正则提取备注逐字稿拼成演讲稿 Markdown
    try:
        print(">>> agent.py: Subprocess finished. Parsing result...", flush=True)
        max_ver = db.exec(
            select(func.max(ConversationVersion.version_number))
            .where(ConversationVersion.session_id == session_id)
        ).one() or 0
        next_ver = max_ver + 1
        
        # 提取合法 HTML 正文
        html_match = re.search(r"(<!DOCTYPE html>.*?</html>)", completion_text, re.DOTALL | re.IGNORECASE)
        html_content = ""
        if html_match:
            html_content = html_match.group(1)
        else:
            cleaned = completion_text
            if "```html" in cleaned:
                parts = cleaned.split("```html")
                cleaned = parts[1].split("```")[0]
            elif "```" in cleaned:
                parts = cleaned.split("```")
                cleaned = parts[1].split("```")[0]
                
            if "<html" in cleaned.lower() and "</html>" in cleaned.lower():
                html_content = cleaned.strip()
                
        if not html_content.strip():
            yield f"data: [ERROR] 大模型生成的输出中未能匹配到合法的 HTML 页面正文。输出预览：{completion_text[:200]}...\n\n"
            return

        # 兜底修复：如果 claude 生成的 HTML 缺少 <div class="deck"> 包裹层，
        # runtime.js 的 querySelector('.deck') 会返回 null 导致整个 PPT 空白渲染。
        # 在此自动检测并注入 .deck 包裹，确保无论 claude 是否遵守规范 PPT 都能正常显示。
        if 'class="deck"' not in html_content and "class='deck'" not in html_content:
            print(">>> agent.py: 未检测到 .deck 容器，自动注入包裹层...", flush=True)
            # 将 <body> 内所有 <section class="slide 内容替换为 <div class="deck"> 包裹形式
            html_content = re.sub(
                r'(<body[^>]*>)(.*?)(</body>)',
                lambda m: m.group(1) + '\n<div class="deck">' + m.group(2) + '</div>\n' + m.group(3),
                html_content,
                flags=re.DOTALL | re.IGNORECASE
            )
            print(">>> agent.py: .deck 包裹注入完成。", flush=True)

        HTML_PPT_DIR = "/Users/xuweiran/.agents/skills/html-ppt"
        target_dir = os.path.join(HTML_PPT_DIR, "examples", str(session_id))
        os.makedirs(target_dir, exist_ok=True)
        target_file = os.path.join(target_dir, f"index_v{next_ver}.html")
        
        with open(target_file, "w", encoding="utf-8") as f:
            f.write(html_content)
            
        preview_url = f"/static/html-ppt/examples/{session_id}/index_v{next_ver}.html"
        
        # 正则提取备注
        extracted_notes = extract_speech_notes_from_html(html_content)
        
        # 写入数据库
        new_ver = ConversationVersion(
            session_id=session_id,
            version_number=next_ver,
            user_feedback=feedback,
            speech_content=extracted_notes,
            ppt_content=preview_url,
            qa_content=json.dumps({"takeaways": [], "qa": []})
        )
        db.add(new_ver)
        db.commit()
        
        yield f"data: [DONE_SAVE] {new_ver.id}\n\n"
        
    except Exception as e:
        print(f">>> agent.py: File write / DB save failed! Error = {e}", flush=True)
        yield f"data: [ERROR] 处理 PPT 文件落盘或保存数据库失败: {str(e)}\n\n"
