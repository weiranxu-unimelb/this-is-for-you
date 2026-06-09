import json
import os
import re
from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session as SQLSession, select, delete, func
from typing import Optional, List, Dict, Any
from datetime import datetime

from database import init_db, get_session, engine
from models import User, Session, ConversationVersion, SystemConfig, TokenLog
from auth import (
    hash_password, verify_password, create_access_token, 
    get_current_user, get_admin_user
)
from file_parser import parse_uploaded_file
from agent import generate_speech_stream

app = FastAPI(title="COSCO SHIPPING 讲堂助手 Agent Backend", version="1.0.0")

# 允许跨域（React 开发环境默认是 5173）
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 挂载本地 html-ppt 资源路径
HTML_PPT_DIR = "/Users/xuweiran/.agents/skills/html-ppt"
if not os.path.exists(HTML_PPT_DIR):
    os.makedirs(HTML_PPT_DIR, exist_ok=True)
app.mount("/static/html-ppt", StaticFiles(directory=HTML_PPT_DIR), name="html-ppt")

# Startup 事件：初始化数据库并创建默认管理员与配置
@app.on_event("startup")
def on_startup():
    init_db()
    with SQLSession(engine) as session:
        # 1. 自动创建默认管理员 (如果不存在任何 admin)
        admin_exists = session.exec(select(User).where(User.role == "admin")).first()
        if not admin_exists:
            admin_user = User(
                username="admin",
                password_hash=hash_password("admin123"), # 默认管理员密码
                department="总部管理部",
                role="admin",
                status="approved"
            )
            session.add(admin_user)
            print(">>> 默认管理员账号创建成功: 用户名 admin, 密码 admin123")
            
        # 2. 初始化系统配置默认值
        default_prompt = (
            "你是一位善于化繁为简、将复杂知识拆解透彻的中远海运 (COSCO SHIPPING) 讲堂特邀导师。\n"
            "你的主旨只有一个：教学与分享。目标是根据用户输入的主题，写出一篇条理清晰、有深度、且让台下同事和领导真正听懂、学到干货的教学型演讲稿。\n\n"
            "【技能规范】\n"
            "1. 拒绝死板套路：严禁套用固定的四段式或模板化大纲。演讲稿的整体结构必须根据用户输入的“演讲主题”和“参考资料”进行最合理、最具逻辑性的动态规划与定制。\n"
            "2. 核心教学逻辑 (一切皆综述，实例来贯穿)：\n"
            "   - 概念综述 (The Overview)：第一部分用最精炼、生动且得体的语言，把本期主题的定义、为什么重要、目前的行业现状用“综述”的形式帮听众梳理清晰。\n"
            "   - 实例拆解 (Example Walk-Through)：这是教学的核心。必须在演讲稿中引入至少一个真实的、完整的业务实例（可以结合中远海运集运、自动化码头或全球供应链的实际案例），以步步拆解 (Walk-Through) 的方式，向听众演示该技术/方法是如何在具体场景中落地和运转的。切忌只讲干巴巴的理论。\n"
            "   - 总结与启示：提炼核心干货，抛出启发性的思考点。\n"
            "3. 教学化表达：文风稳重专业，但绝不教条死板。多用“如我们所知”、“我们来看一个例子”等生动的导师口吻进行引导。使用大方且得体的比喻来科普晦涩的技术术语（如 GSBN、自动化控制、双燃料减排等）。\n"
            "4. 契合企业语境：虽然是教学讲堂，但在案例举例和前景展望时，要自然融入中远海运所处的外贸、航运、智慧码头和绿色双碳等实际企业语境，让教学更接地气。"
        )
        
        configs = {
            "bing_api_key": "", # 微软 Bing 搜索 Key
            "agent_skills_prompt": default_prompt, # Agent 人设
            "token_limit": "500000", # Token 警戒阈值（默认 50万）
            "default_api_key": "", # 全局默认大模型 API Key
            "default_base_url": "https://api.deepseek.com/v1",
            "default_model": "deepseek-chat"
        }
        for k, v in configs.items():
            exists = session.exec(select(SystemConfig).where(SystemConfig.key == k)).first()
            if not exists:
                session.add(SystemConfig(key=k, value=v))
            elif k == "agent_skills_prompt" and ("三个主动适应" in exists.value or not exists.value.strip()):
                # 如果检测到是原有的死板 Prompt 或者为空，强制升级为我们精心准备的高质量教学 Prompt
                exists.value = v
                session.add(exists)
                
        session.commit()

# ==================== AUTH / 用户管理 接口 ====================

@app.post("/api/auth/register")
def register(username: str = Form(...), password: str = Form(...), department: str = Form(...), session: SQLSession = Depends(get_session)):
    """注册账号，初始状态为待审批 (pending)"""
    exists = session.exec(select(User).where(User.username == username)).first()
    if exists:
        raise HTTPException(status_code=400, detail="该用户名已被占用")
        
    new_user = User(
        username=username,
        password_hash=hash_password(password),
        department=department,
        role="user",
        status="pending" # 需管理员同意后才能登录
    )
    session.add(new_user)
    session.commit()
    return {"message": "注册成功，请联系管理员审批激活账号"}

@app.post("/api/auth/login")
def login(username: str = Form(...), password: str = Form(...), session: SQLSession = Depends(get_session)):
    """登录接口，生成 JWT Access Token"""
    user = session.exec(select(User).where(User.username == username)).first()
    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=400, detail="用户名或密码错误")
        
    if user.status != "approved":
        raise HTTPException(
            status_code=403, 
            detail=f"您的账号目前处于 '{user.status}' 状态，请联系管理员审批通过后登录"
        )
        
    access_token = create_access_token(data={"sub": user.username})
    return {
        "access_token": access_token, 
        "token_type": "bearer",
        "user": {
            "username": user.username,
            "role": user.role,
            "department": user.department
        }
    }

@app.get("/api/auth/me")
def get_me(current_user: User = Depends(get_current_user)):
    """获取当前登录的用户资料"""
    # 掩盖 API Key 安全返回
    custom_api = {}
    if current_user.custom_api_settings:
        try:
            custom_api = json.loads(current_user.custom_api_settings)
            if custom_api.get("api_key"):
                # 脱敏显示
                custom_api["api_key"] = custom_api["api_key"][:4] + "********" + custom_api["api_key"][-4:]
        except Exception:
            pass
            
    return {
        "username": current_user.username,
        "role": current_user.role,
        "department": current_user.department,
        "custom_api_settings": custom_api
    }

@app.post("/api/auth/update-password")
def update_password(
    old_password: str = Form(...), 
    new_password: str = Form(...), 
    current_user: User = Depends(get_current_user),
    session: SQLSession = Depends(get_session)
):
    """修改密码"""
    if not verify_password(old_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="旧密码输入错误")
        
    current_user.password_hash = hash_password(new_password)
    session.add(current_user)
    session.commit()
    return {"message": "密码修改成功"}

@app.post("/api/auth/update-api-settings")
def update_api_settings(
    api_key: str = Form(...),
    base_url: str = Form(...),
    model: str = Form(...),
    current_user: User = Depends(get_current_user),
    session: SQLSession = Depends(get_session)
):
    """用户配置属于自己的专属 API 密钥"""
    settings = {
        "api_key": api_key.strip(),
        "base_url": base_url.strip(),
        "model": model.strip()
    }
    current_user.custom_api_settings = json.dumps(settings)
    session.add(current_user)
    session.commit()
    return {"message": "个人 API 配置保存成功"}


# ==================== SESSIONS / 对话管理 接口 ====================

@app.post("/api/sessions")
async def create_session(
    title: str = Form(...),
    parameters_json: str = Form(...), # JSON 字符串形式的表单参数
    file: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    session: SQLSession = Depends(get_session)
):
    """创建新的对话，同时支持解析上传文件"""
    params = json.loads(parameters_json)
    
    # 如果上传了参考文件，进行解析并附加至 parameters 中
    if file and file.filename:
        try:
            parsed_text = await parse_uploaded_file(file)
            # 拼接到参考资料中
            original_ref = params.get("references_text", "")
            params["references_text"] = f"{original_ref}\n\n【参考附件《{file.filename}》】:\n{parsed_text}".strip()
            params["uploaded_files"] = [file.filename]
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
            
    # 新建 Session 记录
    new_sess = Session(
        user_id=current_user.id,
        title=title,
        parameters=json.dumps(params)
    )
    session.add(new_sess)
    session.commit()
    session.refresh(new_sess)
    
    return {"session_id": new_sess.id, "title": new_sess.title, "parameters": params}


@app.post("/api/sessions/{session_id}/update-parameters")
async def update_session_parameters(
    session_id: int,
    parameters_json: str = Form(...),
    file: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    session: SQLSession = Depends(get_session)
):
    """更新会话的参数配置，支持追加上传新的参考文件"""
    sess = session.exec(select(Session).where(Session.id == session_id)).first()
    if not sess:
        raise HTTPException(status_code=404, detail="会话不存在")
    if sess.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="无权操作该会话")
    
    params = json.loads(parameters_json)
    
    # 如果本次附带了新的参考文件，解析后追加到 references_text 中
    if file and file.filename:
        try:
            parsed_text = await parse_uploaded_file(file)
            original_ref = params.get("references_text", "")
            params["references_text"] = f"{original_ref}\n\n【追加参考附件《{file.filename}》】:\n{parsed_text}".strip()
            
            uploaded_files = params.get("uploaded_files", [])
            if not isinstance(uploaded_files, list):
                uploaded_files = []
            if file.filename not in uploaded_files:
                uploaded_files.append(file.filename)
            params["uploaded_files"] = uploaded_files
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        
    sess.parameters = json.dumps(params)
    session.add(sess)
    session.commit()
    return {"message": "会话配置参数更新成功", "parameters": params}



@app.get("/api/sessions")
def list_sessions(current_user: User = Depends(get_current_user), session: SQLSession = Depends(get_session)):
    """获取当前用户的所有会话列表"""
    sess_list = session.exec(
        select(Session)
        .where(Session.user_id == current_user.id)
        .order_by(Session.created_at.desc())
    ).all()
    
    result = []
    for s in sess_list:
        result.append({
            "id": s.id,
            "title": s.title,
            "created_at": s.created_at,
            "parameters": json.loads(s.parameters)
        })
    return result

@app.delete("/api/sessions/{session_id}")
def delete_session(session_id: int, current_user: User = Depends(get_current_user), session: SQLSession = Depends(get_session)):
    """删除会话及其级联数据"""
    sess = session.exec(select(Session).where(Session.id == session_id)).first()
    if not sess:
        raise HTTPException(status_code=404, detail="会话不存在")
        
    if sess.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="无权删除该会话")
        
    session.delete(sess)
    session.commit()
    return {"message": "会话已删除"}

@app.get("/api/sessions/{session_id}/versions")
def get_session_versions(session_id: int, current_user: User = Depends(get_current_user), session: SQLSession = Depends(get_session)):
    """获取某个会话的所有历史版本列表 (按版本号升序)"""
    sess = session.exec(select(Session).where(Session.id == session_id)).first()
    if not sess:
        raise HTTPException(status_code=404, detail="会话不存在")
        
    if sess.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="无权访问该会话内容")
        
    versions = session.exec(
        select(ConversationVersion)
        .where(ConversationVersion.session_id == session_id)
        .order_by(ConversationVersion.version_number.asc())
    ).all()
    
    result = []
    for v in versions:
        ppt_data = None
        slides_url = None
        if v.ppt_content:
            if v.ppt_content.startswith("/static/"):
                slides_url = v.ppt_content
            else:
                try:
                    ppt_data = json.loads(v.ppt_content)
                except Exception:
                    slides_url = v.ppt_content
                    
        result.append({
            "id": v.id,
            "version_number": v.version_number,
            "user_feedback": v.user_feedback,
            "speech_content": v.speech_content,
            "ppt_content": ppt_data,
            "slides_url": slides_url,
            "qa_content": json.loads(v.qa_content) if v.qa_content else None,
            "parameters": json.loads(v.parameters) if getattr(v, "parameters", None) else None,
            "created_at": v.created_at
        })
        
    return {
        "session_id": sess.id,
        "title": sess.title,
        "parameters": json.loads(sess.parameters),
        "versions": result
    }


# ==================== AGENT / 大模型生成 接口 ====================

import uuid
import asyncio

class QueueManager:
    def __init__(self, max_concurrent=2):
        self.max_concurrent = max_concurrent
        self.running_tasks = set()
        self.waiting_tasks = []  # 存储 (task_id, event)
        self.lock = asyncio.Lock()

    async def acquire(self, task_id):
        async with self.lock:
            if len(self.running_tasks) < self.max_concurrent and not self.waiting_tasks:
                self.running_tasks.add(task_id)
                return 0
            
            event = asyncio.Event()
            self.waiting_tasks.append((task_id, event))
            return len(self.waiting_tasks), event

    async def release(self, task_id):
        async with self.lock:
            if task_id in self.running_tasks:
                self.running_tasks.remove(task_id)
            
            self.waiting_tasks = [t for t in self.waiting_tasks if t[0] != task_id]
            
            for _, ev in self.waiting_tasks:
                ev.set()
                ev.clear()

queue_manager = QueueManager(max_concurrent=2)


@app.get("/api/agent/sessions/{session_id}/generate-speech")
async def generate_speech_api(
    session_id: int, 
    feedback: Optional[str] = None, 
    current_user: User = Depends(get_current_user),
    db: SQLSession = Depends(get_session)
):
    """
    一键流式生成/修改 PPT HTML 并自动提取演讲逐字稿备注的 SSE 接口。
    """
    # 查找会话
    sess = db.exec(select(Session).where(Session.id == session_id)).first()
    if not sess:
        raise HTTPException(status_code=404, detail="会话不存在")
        
    if sess.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="无权操作该会话")
        
    # 准备历史对话消息链
    history_messages = []
    if feedback:
        # 如果是修改反馈，提取历史演讲备注正文
        all_versions = db.exec(
            select(ConversationVersion)
            .where(ConversationVersion.session_id == session_id)
            .order_by(ConversationVersion.version_number.asc())
        ).all()
        for v in all_versions:
            if v.version_number == 1:
                history_messages.append({"role": "assistant", "content": v.speech_content})
            else:
                history_messages.append({"role": "user", "content": v.user_feedback})
                history_messages.append({"role": "assistant", "content": v.speech_content})

    params = json.loads(sess.parameters)
    task_id = str(uuid.uuid4())

    # 包装流式响应生成器
    async def sse_event_stream():
        # 1. 尝试获取生成通道
        res = await queue_manager.acquire(task_id)
        if res != 0:
            pos, event = res
            try:
                while True:
                    async with queue_manager.lock:
                        if task_id in queue_manager.running_tasks:
                            break
                        # 重新计算在排队队列中的最新位置
                        pos = -1
                        for i, (tid, _) in enumerate(queue_manager.waiting_tasks):
                            if tid == task_id:
                                pos = i + 1
                                break
                    
                    if pos == -1:
                        break
                        
                    yield f"data: [INFO] 系统的生成通道正忙，您当前正在排队，前面还有 {pos} 个人，请稍候...\n\n"
                    
                    try:
                        await asyncio.wait_for(event.wait(), timeout=2.0)
                    except asyncio.TimeoutError:
                        pass
                    event.clear()
            except asyncio.CancelledError:
                await queue_manager.release(task_id)
                raise

        # 2. 通道已获取，开始生成
        try:
            yield f"data: [INFO] 已为您分配生成通道，开始构建 PPT 与演讲稿...\n\n"
            async for chunk in generate_speech_stream(current_user, db, session_id, params, history_messages, feedback):
                yield chunk
        except Exception as e:
            yield f"data: [ERROR] 生成失败: {str(e)}\n\n"
        finally:
            # 3. 彻底释放通道，并唤醒下一位
            await queue_manager.release(task_id)

    return StreamingResponse(sse_event_stream(), media_type="text/event-stream")




@app.post("/api/agent/versions/{version_id}/update-theme")
def update_version_theme(
    version_id: int,
    theme: str = Form(...),
    canvas_fx: Optional[str] = Form("无"),
    current_user: User = Depends(get_current_user),
    db: SQLSession = Depends(get_session)
):
    """
    轻量级秒级修改已生成的 HTML PPT 的主题和动画背景（落盘保存），而无需重新让 Claude 生成整个大纲。
    """
    ver = db.exec(select(ConversationVersion).where(ConversationVersion.id == version_id)).first()
    if not ver:
        raise HTTPException(status_code=404, detail="对应的版本记录不存在")
        
    sess = db.exec(select(Session).where(Session.id == ver.session_id)).first()
    if not sess or sess.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="无权操作该数据")
        
    # 解析出当前 HTML 文件的本地路径
    if not ver.ppt_content or not ver.ppt_content.startswith("/static/html-ppt/"):
        raise HTTPException(status_code=400, detail="当前版本尚未生成 HTML PPT，无法直接更新主题")
        
    relative_path = ver.ppt_content.replace("/static/html-ppt/", "")
    HTML_PPT_DIR = "/Users/xuweiran/.agents/skills/html-ppt"
    file_path = os.path.join(HTML_PPT_DIR, relative_path)
    
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="PPT HTML 文件在本地磁盘中不存在")
        
    try:
        with open(file_path, "r", encoding="utf-8") as f:
            content = f.read()
            
        # 1. 用正则替换主题 CSS 引入
        # 形如：<link rel="stylesheet" href="../../assets/themes/minimal-white.css">
        theme_pattern = r'(<link\s+[^>]*href=["\']\.\./\.\./assets/themes/)([^"\']+)(\.css["\'][^>]*>)'
        content = re.sub(theme_pattern, rf'\g<1>{theme}\g<3>', content)
        
        # 2. 如果指定了 Canvas FX，我们把 FX 动效添加/修改到幻灯片节点上
        if canvas_fx and canvas_fx != "无":
            content = re.sub(r'data-fx="[^"]*"', f'data-fx="{canvas_fx}"', content)
            if "fx-runtime.js" not in content:
                script_tag = '<script src="../../assets/animations/fx-runtime.js"></script>\n</body>'
                content = content.replace("</body>", script_tag)
        else:
            content = re.sub(r'data-fx="[^"]*"', 'data-fx=""', content)
            
        # 3. 更新 Session 参数中的 theme 和 canvasFx
        sess_params = json.loads(sess.parameters)
        sess_params["theme"] = theme
        sess_params["canvasFx"] = canvas_fx
        sess.parameters = json.dumps(sess_params)
        db.add(sess)
        
        with open(file_path, "w", encoding="utf-8") as f:
            f.write(content)
            
        db.add(ver)
        db.commit()
        return {"message": "主题样式已实时落盘更新！", "slides_url": ver.ppt_content}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"保存主题配置失败: {str(e)}")


# ==================== ADMIN / 管理员后台 接口 ====================

@app.get("/api/admin/users/pending")
def list_pending_users(admin: User = Depends(get_admin_user), session: SQLSession = Depends(get_session)):
    """获取待审批的用户列表"""
    return session.exec(select(User).where(User.status == "pending")).all()

@app.post("/api/admin/users/{user_id}/approve")
def approve_user(user_id: int, status: str = Form(...), admin: User = Depends(get_admin_user), session: SQLSession = Depends(get_session)):
    """审批用户（通过 approved 或拒绝 rejected）"""
    if status not in ["approved", "rejected"]:
        raise HTTPException(status_code=400, detail="非法状态值")
        
    user = session.exec(select(User).where(User.id == user_id)).first()
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")
        
    user.status = status
    session.add(user)
    session.commit()
    return {"message": f"用户 {user.username} 状态已更新为 '{status}'"}

@app.get("/api/admin/users")
def list_all_users(admin: User = Depends(get_admin_user), session: SQLSession = Depends(get_session)):
    """获取系统中所有效用户"""
    return session.exec(select(User)).all()

@app.get("/api/admin/system-config")
def get_system_config(admin: User = Depends(get_admin_user), session: SQLSession = Depends(get_session)):
    """获取当前的全局系统参数配置（已弃用，返回最简配置）"""
    return {"token_limit": "500000"}

@app.post("/api/admin/system-config")
def update_system_config(
    admin: User = Depends(get_admin_user),
    session: SQLSession = Depends(get_session)
):
    """更新全局系统配置（已弃用，直接返回成功）"""
    return {"message": "全局配置更新成功"}

@app.get("/api/admin/token-stats")
def get_token_stats(admin: User = Depends(get_admin_user), session: SQLSession = Depends(get_session)):
    """获取 Token 审计指标（已弃用，返回空假数据）"""
    return {
        "total_tokens": 0,
        "prompt_tokens": 0,
        "completion_tokens": 0,
        "token_limit": 500000,
        "alert_triggered": False,
        "user_stats": [],
        "model_stats": []
    }

@app.post("/api/admin/clear-data")
def clear_system_data(admin: User = Depends(get_admin_user), session: SQLSession = Depends(get_session)):
    """
    一键清理历史对话数据，释放服务器空间。
    此操作将清空 sessions 表和 conversation_versions 表（用户和配置保留）。
    """
    try:
        # SQLModel / SQLAlchemy 支持 text 执行批量清空
        session.exec(delete(Session))
        session.exec(delete(TokenLog)) # 清空日志
        session.commit()
        return {"message": "历史对话会话与 Token 日志已成功清空，本地存储已释放！"}
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail=f"清理失败: {str(e)}")
