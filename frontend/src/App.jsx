import React, { useState, useEffect, useRef } from "react";
import { 
  Send, Plus, Trash2, Settings, ShieldAlert, LogOut, FileText, 
  Presentation, ChevronRight, ChevronLeft, Upload, FileUp, Sparkles,
  UserCheck, AlertTriangle, Database, Info, Copy, RefreshCw, Key
} from "lucide-react";

// 后端 API 地址：动态侦测当前访问的域名/IP，以完美支持本地和同局域网设备访问
const API_BASE = `${window.location.protocol}//${window.location.hostname}:8000`;

const THEMES = [
  "minimal-white", "editorial-serif", "soft-pastel", "sharp-mono", "arctic-cool",
  "sunset-warm", "catppuccin-latte", "catppuccin-mocha", "dracula", "tokyo-night",
  "nord", "solarized-light", "gruvbox-dark", "rose-pine", "neo-brutalism",
  "glassmorphism", "bauhaus", "swiss-grid", "terminal-green", "xiaohongshu-white",
  "rainbow-gradient", "aurora", "blueprint", "memphis-pop", "cyberpunk-neon",
  "y2k-chrome", "retro-tv", "japanese-minimal", "vaporwave", "midcentury",
  "corporate-clean", "academic-paper", "news-broadcast", "pitch-deck-vc",
  "magazine-bold", "engineering-whiteprint"
];

// 行内 Markdown 解析器（加粗、行内代码等）
const parseInlineMarkdown = (text) => {
  if (!text) return "";
  
  // 1. 处理加粗 **bold**
  const boldParts = text.split(/\*\*([^*]+)\*\*/g);
  if (boldParts.length > 1) {
    return boldParts.map((part, idx) => {
      if (idx % 2 === 1) {
        return <strong key={idx} style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>{part}</strong>;
      }
      return parseInlineMarkdown(part);
    });
  }

  // 2. 处理行内代码 `code`
  const codeParts = text.split(/`([^`]+)`/g);
  if (codeParts.length > 1) {
    return codeParts.map((part, idx) => {
      if (idx % 2 === 1) {
        return <code key={idx} style={{ background: 'var(--bg-secondary)', padding: '2px 4px', borderRadius: '4px', fontFamily: 'monospace', fontSize: '12px' }}>{part}</code>;
      }
      return parseInlineMarkdown(part);
    });
  }

  return text;
};

// 极简零依赖的 Markdown 段落/行级渲染器
const renderMarkdown = (text) => {
  if (!text) return null;
  const lines = text.split("\n");
  
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px', color: 'var(--text-primary)', lineHeight: '1.6' }}>
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        
        // H1 标题
        if (trimmed.startsWith("# ")) {
          return (
            <h1 key={idx} style={{ 
              fontSize: '22px', fontWeight: 'bold', margin: '20px 0 10px 0', 
              color: 'var(--cosco-blue)', borderBottom: '1px solid var(--border-color)', 
              paddingBottom: '8px' 
            }}>
              {trimmed.replace("# ", "")}
            </h1>
          );
        }
        // H2 标题
        if (trimmed.startsWith("## ")) {
          return (
            <h2 key={idx} style={{ 
              fontSize: '18px', fontWeight: 'bold', margin: '16px 0 8px 0', 
              color: 'var(--cosco-blue-hover, #003d7a)' 
            }}>
              {trimmed.replace("## ", "")}
            </h2>
          );
        }
        // H3 标题
        if (trimmed.startsWith("### ")) {
          return (
            <h3 key={idx} style={{ 
              fontSize: '15px', fontWeight: 'bold', margin: '12px 0 6px 0',
              color: 'var(--text-primary)' 
            }}>
              {trimmed.replace("### ", "")}
            </h3>
          );
        }
        // 列表项
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return (
            <div key={idx} style={{ 
              display: 'flex', alignItems: 'flex-start', gap: '8px', 
              paddingLeft: '12px', margin: '2px 0' 
            }}>
              <span style={{ color: 'var(--cosco-blue)', fontSize: '14px', lineHeight: '1.6' }}>•</span>
              <span style={{ flex: 1 }}>{parseInlineMarkdown(trimmed.substring(2))}</span>
            </div>
          );
        }
        // 数字列表项
        if (/^\d+\.\s/.test(trimmed)) {
          const numMatch = trimmed.match(/^(\d+)\.\s(.*)/);
          if (numMatch) {
            return (
              <div key={idx} style={{ 
                display: 'flex', alignItems: 'flex-start', gap: '8px', 
                paddingLeft: '12px', margin: '2px 0' 
              }}>
                <span style={{ color: 'var(--cosco-blue)', fontWeight: 'bold', minWidth: '16px' }}>{numMatch[1]}.</span>
                <span style={{ flex: 1 }}>{parseInlineMarkdown(numMatch[2])}</span>
              </div>
            );
          }
        }
        // 引用块
        if (trimmed.startsWith("> ")) {
          return (
            <blockquote key={idx} style={{ 
              borderLeft: '4px solid var(--cosco-blue)', background: 'var(--bg-secondary)', 
              padding: '8px 14px', margin: '6px 0', borderRadius: '4px', 
              color: 'var(--text-secondary)', fontStyle: 'italic' 
            }}>
              {parseInlineMarkdown(trimmed.substring(2))}
            </blockquote>
          );
        }
        // 空行
        if (trimmed === "") {
          return <div key={idx} style={{ height: '6px' }} />;
        }
        
        // 普通段落
        return (
          <p key={idx} style={{ margin: '4px 0', textIndent: trimmed.startsWith(" ") ? '2em' : '0' }}>
            {parseInlineMarkdown(line)}
          </p>
        );
      })}
    </div>
  );
};

const TEMPLATES = [
  { value: "xhs-white-editorial", label: "小红书白底杂志风 (xhs-white-editorial)" },
  { value: "graphify-dark-graph", label: "暗底 + 力导向知识图谱 (graphify-dark-graph)" },
  { value: "knowledge-arch-blueprint", label: "蓝图 / 架构图风 (knowledge-arch-blueprint)" },
  { value: "hermes-cyber-terminal", label: "终端 cyberpunk 风 (hermes-cyber-terminal)" },
  { value: "obsidian-claude-gradient", label: "紫色渐变卡 (obsidian-claude-gradient)" },
  { value: "testing-safety-alert", label: "红/琥珀警示风 (testing-safety-alert)" },
  { value: "xhs-pastel-card", label: "柔和马卡龙图文 (xhs-pastel-card)" },
  { value: "dir-key-nav-minimal", label: "方向键极简 (dir-key-nav-minimal)" },
  { value: "pitch-deck", label: "投资人 pitch 场景 (pitch-deck)" },
  { value: "product-launch", label: "产品发布会场景 (product-launch)" },
  { value: "tech-sharing", label: "技术分享场景 (tech-sharing)" },
  { value: "weekly-report", label: "工作周报汇报场景 (weekly-report)" },
  { value: "xhs-post", label: "小红书图文 9页 3:4 (xhs-post)" },
  { value: "course-module", label: "教学模块场景 (course-module)" },
  { value: "presenter-mode-reveal", label: "🎤 演讲者模式专用 (presenter-mode-reveal)" }
];

const CANVAS_FXS = [
  "无", "particle-burst", "confetti-cannon", "firework", "starfield", "matrix-rain",
  "knowledge-graph", "neural-net", "constellation", "orbit-ring", "galaxy-swirl",
  "word-cascade", "letter-explode", "chain-react", "magnetic-field", "data-stream",
  "gradient-blob", "sparkle-trail", "shockwave", "typewriter-multi", "counter-explosion"
];

export default function App() {
  // --- 认证相关状态 ---
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [user, setUser] = useState(JSON.parse(localStorage.getItem("user") || "null"));
  const [isLogin, setIsLogin] = useState(true); // 登录还是注册
  const [authForm, setAuthForm] = useState({ username: "", password: "", department: "" });
  
  // --- 界面控制与全局预警 ---
  const [toast, setToast] = useState({ show: false, message: "" });
  const [tokenAlert, setTokenAlert] = useState({ triggered: false, total: 0, limit: 500000 });
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [adminTab, setAdminTab] = useState("users"); // users, token, prompt, config
  
  // --- 会话与生成状态 ---
  const [sessions, setSessions] = useState([]);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [sessionDetail, setSessionDetail] = useState(null); // 包含版本列表等
  const [activeVersionIndex, setActiveVersionIndex] = useState(0); // 当前显示的版本下标
  const [activeTab, setActiveTab] = useState("speech"); // speech, ppt
  const currentVersion = sessionDetail?.versions?.[activeVersionIndex] || null;
  
  // --- 正在生成/流式状态 ---
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingInfo, setGeneratingInfo] = useState("");
  const [streamingText, setStreamingText] = useState("");
  const [feedbackInput, setFeedbackInput] = useState("");
  
  // --- 表单输入参数 (生成一版后保留在左侧) ---
  const [parameters, setParameters] = useState({
    name: user?.username || "",
    department: user?.department || "",
    topic: "",
    theme: "minimal-white",
    deckTemplate: "presenter-mode-reveal",
    canvasFx: "无",
    key_points: "",
    references_text: "",
    uploaded_files: []
  });
  const [showRefPreviewModal, setShowRefPreviewModal] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = useRef(null);
  // 聊天区追加文件上传（已有会话时的迭代修改附件）
  const [chatSelectedFile, setChatSelectedFile] = useState(null);
  const chatFileInputRef = useRef(null);

  
  // --- 个人 API 设置与改密表单 ---
  const [apiSettings, setApiSettings] = useState({ api_key: "", base_url: "", model: "deepseek-chat" });
  const [passwordForm, setPasswordForm] = useState({ old_password: "", new_password: "" });

  // --- 管理员数据 ---
  const [pendingUsers, setPendingUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [adminStats, setAdminStats] = useState(null);
  const [adminConfig, setAdminConfig] = useState({
    default_api_key: "", default_base_url: "", default_model: "",
    bing_api_key: "", agent_skills_prompt: "", token_limit: "500000"
  });

  // 辅助 Toast 弹出
  const showToast = (msg) => {
    setToast({ show: true, message: msg });
    setTimeout(() => setToast({ show: false, message: "" }), 3000);
  };

  // --- 挂载时拉取用量与会话 ---
  useEffect(() => {
    if (token) {
      fetchSessions();
      checkTokenUsage();
      fetchMe();
    }
  }, [token]);

  // --- 切换版本时自动还原该版本独立的 parameters 配置参数 ---
  useEffect(() => {
    if (sessionDetail && sessionDetail.versions && sessionDetail.versions[activeVersionIndex]) {
      const currentVersion = sessionDetail.versions[activeVersionIndex];
      if (currentVersion.parameters) {
        setParameters(currentVersion.parameters);
      } else {
        // 兼容未存有参数的旧版，降级使用 Session 级的参数
        setParameters({
          name: sessionDetail.parameters?.name || user?.username || "",
          department: sessionDetail.parameters?.department || user?.department || "",
          topic: sessionDetail.parameters?.topic || "",
          key_points: sessionDetail.parameters?.key_points || "",
          references_text: sessionDetail.parameters?.references_text || "",
          uploaded_files: sessionDetail.parameters?.uploaded_files || [],
          theme: sessionDetail.parameters?.theme || "minimal-white",
          deckTemplate: sessionDetail.parameters?.deckTemplate || "presenter-mode-reveal",
          canvasFx: sessionDetail.parameters?.canvasFx || "无"
        });
      }
    }
  }, [activeVersionIndex, sessionDetail]);

  const fetchMe = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.custom_api_settings) {
          setApiSettings({
            api_key: data.custom_api_settings.api_key || "",
            base_url: data.custom_api_settings.base_url || "https://api.deepseek.com/v1",
            model: data.custom_api_settings.model || "deepseek-chat"
          });
        }
      } else if (res.status === 401 || res.status === 403) {
        // Token 失效或串线，直接强制清理并退出
        handleLogout();
      }
    } catch (e) {}
  };

  const checkTokenUsage = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/token-stats`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setTokenAlert({
          triggered: data.alert_triggered,
          total: data.total_tokens,
          limit: data.token_limit
        });
      } else if (res.status === 401 || res.status === 403) {
        handleLogout();
      }
    } catch (e) {}
  };

  const fetchSessions = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/sessions`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSessions(data);
      } else if (res.status === 401 || res.status === 403) {
        handleLogout();
      }
    } catch (e) {
      showToast("获取会话列表失败");
    }
  };

  // --- 用户注册与登录 ---
  const handleAuth = async (e) => {
    e.preventDefault();
    const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
    const formData = new FormData();
    formData.append("username", authForm.username);
    formData.append("password", authForm.password);
    if (!isLogin) {
      formData.append("department", authForm.department);
    }

    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        body: formData
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.detail || "操作失败");
        return;
      }
      
      if (isLogin) {
        localStorage.setItem("token", data.access_token);
        localStorage.setItem("user", JSON.stringify(data.user));
        setToken(data.access_token);
        setUser(data.user);
        setParameters(prev => ({ ...prev, name: data.user.username, department: data.user.department }));
        showToast("登录成功");
      } else {
        showToast(data.message || "注册成功，请联系管理员激活");
        setIsLogin(true);
      }
    } catch (err) {
      showToast("网络请求错误");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setUser(null);
    setCurrentSessionId(null);
    setSessionDetail(null);
    setSessions([]);
    showToast("已安全退出登录");
  };

  // --- 对话会话切换与删除 ---
  const handleSelectSession = async (id) => {
    if (isGenerating) return;
    try {
      const res = await fetch(`${API_BASE}/api/sessions/${id}/versions`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentSessionId(id);
        setSessionDetail(data);
        setActiveVersionIndex(data.versions.length - 1);
        
        // 恢复左侧的原始参数配置，并安全补全默认值
        const loadedParams = data.parameters || {};
        setParameters({
          name: loadedParams.name || user?.username || "",
          department: loadedParams.department || user?.department || "",
          topic: loadedParams.topic || "",
          key_points: loadedParams.key_points || "",
          references_text: loadedParams.references_text || "",
          uploaded_files: loadedParams.uploaded_files || [],
          theme: loadedParams.theme || "minimal-white",
          deckTemplate: loadedParams.deckTemplate || "presenter-mode-reveal",
          canvasFx: loadedParams.canvasFx || "无"
        });
        setSelectedFile(null);
        setChatSelectedFile(null);
        setActiveTab("speech");
      }
    } catch (e) {
      showToast("载入会话详情失败");
    }
  };

  const handleDeleteSession = async (e, id) => {
    e.stopPropagation();
    if (isGenerating) return;
    if (!window.confirm("确定要删除此讲堂对话及其所有历史版本吗？")) return;
    
    try {
      const res = await fetch(`${API_BASE}/api/sessions/${id}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        showToast("会话已删除");
        fetchSessions();
        if (currentSessionId === id) {
          setCurrentSessionId(null);
          setSessionDetail(null);
        }
      }
    } catch (e) {
      showToast("删除会话失败");
    }
  };

  const handleNewSession = () => {
    if (isGenerating) return;
    setCurrentSessionId(null);
    setSessionDetail(null);
    setSelectedFile(null);
    setChatSelectedFile(null);
    setParameters({
      name: user?.username || "",
      department: user?.department || "",
      topic: "",
      key_points: "",
      references_text: "",
      uploaded_files: [],
      theme: "minimal-white",
      deckTemplate: "presenter-mode-reveal",
      canvasFx: "无"
    });
    showToast("已切换到新建讲堂配置");
  };

  // --- 快捷 Prompt 模板一键应用与实时切换主题/特效 ---
  const handleApplyPromptTemplate = (tplType) => {
    if (tplType === "tech") {
      setParameters(prev => ({
        ...prev,
        topic: "做一份 8 页的技术分享 slides，用 cyberpunk 主题",
        theme: "cyberpunk-neon",
        deckTemplate: "tech-sharing",
        canvasFx: "matrix-rain"
      }));
      showToast("已应用【8页技术分享 slides】快捷配置，可在左侧微调参数");
    } else if (tplType === "pitch") {
      setParameters(prev => ({
        ...prev,
        topic: "把这段 outline 变成投资人 pitch deck",
        theme: "pitch-deck-vc",
        deckTemplate: "pitch-deck",
        canvasFx: "无"
      }));
      showToast("已应用【投资人 Pitch Deck】快捷配置，可在左侧微调参数");
    } else if (tplType === "xhs") {
      setParameters(prev => ({
        ...prev,
        topic: "做一个小红书图文，9 张，白底柔和风",
        theme: "xiaohongshu-white",
        deckTemplate: "xhs-post",
        canvasFx: "无"
      }));
      showToast("已应用【小红书图文】快捷配置，可在左侧微调参数");
    } else if (tplType === "presenter") {
      setParameters(prev => ({
        ...prev,
        topic: "做一份带演讲者模式的产品分享，我想要有逐字稿",
        theme: "minimal-white",
        deckTemplate: "presenter-mode-reveal",
        canvasFx: "无"
      }));
      showToast("已应用【带演讲者模式的产品分享】快捷配置，可在左侧微调参数");
    }
  };

  const handleThemeChange = async (newTheme) => {
    setParameters(prev => ({ ...prev, theme: newTheme }));
    
    // 1. 实时预览切换：优先尝试发送 postMessage 绕过跨域限制实时换肤
    const iframe = document.getElementById("ppt-preview-iframe");
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage({
        type: "UPDATE_THEME_FX",
        theme: newTheme,
        canvasFx: parameters.canvasFx
      }, "*");
      
      try {
        const doc = iframe.contentDocument || iframe.contentWindow.document;
        const links = doc.getElementsByTagName("link");
        for (let link of links) {
          if (link.href && link.href.includes("/assets/themes/")) {
            link.href = `${API_BASE}/static/html-ppt/assets/themes/${newTheme}.css`;
            break;
          }
        }
      } catch (e) {}
    }
    
    // 2. 落盘保存
    if (currentVersion && currentVersion.slides_url) {
      try {
        const formData = new FormData();
        formData.append("theme", newTheme);
        formData.append("canvas_fx", parameters.canvasFx);
        
        const res = await fetch(`${API_BASE}/api/agent/versions/${currentVersion.id}/update-theme`, {
          method: "POST",
          headers: { "Authorization": `Bearer ${token}` },
          body: formData
        });
        
        if (res.ok) {
          const data = await res.json();
          currentVersion.slides_url = data.slides_url;
        }
      } catch (err) {
        console.error("Failed to save updated theme: ", err);
      }
    }
  };

  const handleCanvasFxChange = async (newFx) => {
    setParameters(prev => ({ ...prev, canvasFx: newFx }));
    
    // 1. 实时特效切换：优先发送 postMessage
    const iframe = document.getElementById("ppt-preview-iframe");
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage({
        type: "UPDATE_THEME_FX",
        theme: parameters.theme,
        canvasFx: newFx
      }, "*");
      
      try {
        const doc = iframe.contentDocument || iframe.contentWindow.document;
        const slides = doc.querySelectorAll(".slide");
        slides.forEach(slide => {
          slide.setAttribute("data-fx", newFx === "无" ? "" : newFx);
        });
      } catch (e) {}
    }
    
    // 2. 落盘保存 并 重载 iframe 兜底
    if (currentVersion && currentVersion.slides_url) {
      try {
        const formData = new FormData();
        formData.append("theme", parameters.theme);
        formData.append("canvas_fx", newFx);
        
        const res = await fetch(`${API_BASE}/api/agent/versions/${currentVersion.id}/update-theme`, {
          method: "POST",
          headers: { "Authorization": `Bearer ${token}` },
          body: formData
        });
        
        if (res.ok) {
          setTimeout(() => {
            if (iframe) {
              iframe.src = iframe.src;
            }
          }, 200);
        }
      } catch (err) {
        console.error("Failed to save updated FX: ", err);
      }
    }
  };

  // --- 文件选择与拖拽处理 ---
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  // --- 大模型流式演讲稿生成 (SSE) ---
  const handleGenerateSpeech = async (feedbackText = null) => {
    if (isGenerating) return;
    
    let sessId = currentSessionId;
    
    // 1. 如果是新建会话状态，先往后端建立会话记录
    if (!currentSessionId) {
      if (!parameters.topic.trim()) {
        showToast("请输入演讲主题");
        return;
      }
      
      setIsGenerating(true);
      setGeneratingInfo("正在上传并提取文档资料数据...");
      
      const formData = new FormData();
      formData.append("title", parameters.topic);
      formData.append("parameters_json", JSON.stringify(parameters));
      if (selectedFile) {
        formData.append("file", selectedFile);
      }
      
      try {
        const res = await fetch(`${API_BASE}/api/sessions`, {
          method: "POST",
          headers: { "Authorization": `Bearer ${token}` },
          body: formData
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.detail || "创建会话失败");
          setIsGenerating(false);
          return;
        }
        sessId = data.session_id;
        setCurrentSessionId(sessId);
        fetchSessions();
      } catch (e) {
        showToast("创建会话时发生网络错误");
        setIsGenerating(false);
        return;
      }
    }
    
    // 1.5. 如果会话已存在，先将左侧参数配置更新同步到后端（顺带上传聊天框里新附加的文件）
    if (currentSessionId) {
      try {
        const updateFormData = new FormData();
        updateFormData.append("parameters_json", JSON.stringify(parameters));
        // 如果聊天框里有新上传的文件，一并传给 update-parameters 接口进行解析追加
        if (chatSelectedFile) {
          updateFormData.append("file", chatSelectedFile);
        }
        const updateRes = await fetch(`${API_BASE}/api/sessions/${currentSessionId}/update-parameters`, {
          method: "POST",
          headers: { "Authorization": `Bearer ${token}` },
          body: updateFormData
        });
        if (updateRes.ok) {
          const updData = await updateRes.json();
          // 如果后端返回了更新后的 parameters（含解析后的文件内容），同步更新本地 state
          if (updData.parameters) {
            setParameters(prev => ({ ...prev, references_text: updData.parameters.references_text || prev.references_text }));
          }
        }
      } catch (e) {
        console.warn("Failed to sync parameters to backend: ", e);
      }
    }

    
    // 2. 开启流式 SSE 生成演讲稿
    setIsGenerating(true);
    setStreamingText("");
    setGeneratingInfo("大模型正在构思并生成正式演讲稿...");
    setActiveTab("speech");

    let url = `${API_BASE}/api/agent/sessions/${sessId}/generate-speech?token=${encodeURIComponent(token)}`;
    if (feedbackText) {
      url += `&feedback=${encodeURIComponent(feedbackText)}`;
    }

    try {
      const eventSource = new EventSource(url);
      
      eventSource.onmessage = (event) => {
        const rawData = event.data;
        
        if (rawData.startsWith("[INFO]")) {
          setGeneratingInfo(rawData.replace("[INFO]", "").trim());
        } else if (rawData.startsWith("[ERROR]")) {
          showToast(rawData.replace("[ERROR]", "").trim());
          eventSource.close();
          setIsGenerating(false);
        } else if (rawData.startsWith("[DONE_SAVE]")) {
          // 保存完毕，重新加载整个会话详情以保持最新的数据库版本
          const newVerId = rawData.replace("[DONE_SAVE]", "").trim();
          eventSource.close();
          setIsGenerating(false);
          setFeedbackInput("");
          setSelectedFile(null);
          setChatSelectedFile(null); // 清空聊天区的追加文件
          handleSelectSession(sessId);
          checkTokenUsage();
          showToast("演讲稿生成并保存成功！");

        } else {
          // 普通流式文字输入
          try {
            const payload = JSON.parse(rawData);
            setStreamingText(prev => prev + payload.content);
          } catch (e) {}
        }
      };

      eventSource.onerror = (e) => {
        // SSE 断连处理
        eventSource.close();
        setIsGenerating(false);
      };

    } catch (e) {
      showToast("连接生成流失败");
      setIsGenerating(false);
    }
  };

  // --- 导出 PPT 页面为 PDF / HTML 打印形式 ---
  const handleExportPPT = () => {
    if (!sessionDetail) return;
    const version = sessionDetail.versions[activeVersionIndex];
    if (!version || !version.ppt_content) return;
    
    const pptSlides = version.ppt_content;
    const qaData = version.qa_content ? version.qa_content : { qa: [], takeaways: [] };
    
    // 打开一个新标签页，并用精致的 CSS 对幻灯片进行布局，支持用户按 Ctrl+P 导出高分辨率 PDF
    const printWindow = window.open("", "_blank");
    printWindow.document.write(`
      <html>
        <head>
          <title>${sessionDetail.title} - COSCO SHIPPING 汇报幻灯片</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;600&display=swap');
            body {
              font-family: 'Outfit', -apple-system, sans-serif;
              background-color: #fafafa;
              margin: 0;
              padding: 40px;
            }
            .slide-page {
              background-color: #fff;
              width: 100%;
              max-width: 960px;
              aspect-ratio: 16/9;
              border: 1px solid #ddd;
              border-top: 5px solid #002F6C;
              box-shadow: 0 4px 12px rgba(0,0,0,0.05);
              padding: 40px;
              margin: 0 auto 40px auto;
              box-sizing: border-box;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              page-break-after: always;
            }
            .header {
              display: flex;
              justify-content: space-between;
              align-items: center;
            }
            .logo {
              height: 32px;
            }
            .title-area {
              margin-top: 15px;
            }
            .title {
              font-size: 24px;
              font-weight: 700;
              color: #002F6C;
            }
            .subtitle {
              font-size: 14px;
              color: #666;
              margin-top: 4px;
            }
            .body {
              flex: 1;
              display: flex;
              flex-direction: column;
              justify-content: center;
              margin: 20px 0;
            }
            .bullets {
              font-size: 16px;
              line-height: 1.8;
              color: #333;
              margin-left: 20px;
            }
            .bullets li {
              margin-bottom: 8px;
            }
            .footer {
              display: flex;
              justify-content: space-between;
              font-size: 11px;
              color: #888;
              border-top: 1px solid #eee;
              padding-top: 10px;
            }
            @media print {
              body { padding: 0; background-color: #fff; }
              .slide-page {
                box-shadow: none;
                border: none;
                margin: 0;
                page-break-after: always;
              }
            }
          </style>
        </head>
        <body>
          ${pptSlides.map((slide, idx) => `
            <div class="slide-page">
              <div class="header">
                <div></div>
                <img class="logo" src="/cosco_logo.png" alt="COSCO SHIPPING" />
              </div>
              <div class="title-area">
                <div class="title">${slide.title}</div>
                ${slide.subtitle ? `<div class="subtitle">${slide.subtitle}</div>` : ''}
              </div>
              <div class="body">
                <ul class="bullets">
                  ${slide.bullets.map(b => `<li>${b}</li>`).join("")}
                </ul>
              </div>
              <div class="footer">
                <div>中远海运学习讲堂 · ${parameters.department}</div>
                <div>第 ${idx + 1} 页 / 共 ${pptSlides.length + 1} 页</div>
              </div>
            </div>
          `).join("")}
          
          <!-- 尾页展示 Q&A 与要点 -->
          <div class="slide-page">
            <div class="header">
              <div></div>
              <img class="logo" src="/cosco_logo.png" alt="COSCO SHIPPING" />
            </div>
            <div class="title-area">
              <div class="title">讲堂要点提炼与领导潜在提问 (Q&A)</div>
              <div class="subtitle">向上汇报与互动答辩备忘</div>
            </div>
            <div class="body" style="font-size: 13px; line-height: 1.5; color: #444; overflow: hidden;">
              <strong>【核心提炼】</strong>
              <ul style="margin-left: 20px; margin-bottom: 12px;">
                ${(qaData.takeaways || []).map(t => `<li>${t}</li>`).join("")}
              </ul>
              <strong>【模拟 Q&A】</strong>
              <div style="margin-left: 10px;">
                ${(qaData.qa || []).slice(0, 2).map((q, i) => `
                  <div style="margin-bottom: 6px;">
                    <strong>问: ${q.question}</strong><br/>
                    <span style="color:#666;">答: ${q.answer}</span>
                  </div>
                `).join("")}
              </div>
            </div>
            <div class="footer">
              <div>中远海运学习讲堂 · ${parameters.department}</div>
              <div>第 ${pptSlides.length + 1} 页 / 共 ${pptSlides.length + 1} 页</div>
            </div>
          </div>
          
          <script>
            window.onload = function() {
              // 自动拉起系统打印
              window.print();
            }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // --- 管理员操作逻辑 ---
  const handleOpenAdmin = async () => {
    setShowAdminModal(true);
    fetchAdminData();
  };

  const fetchAdminData = async () => {
    try {
      // 1. 待审核用户
      const resPending = await fetch(`${API_BASE}/api/admin/users/pending`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (resPending.ok) setPendingUsers(await resPending.json());

      // 2. 所有用户
      const resAll = await fetch(`${API_BASE}/api/admin/users`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (resAll.ok) setAllUsers(await resAll.json());


    } catch (e) {
      showToast("拉取管理员数据失败");
    }
  };

  const handleApproveUser = async (uid, isApprove) => {
    const status = isApprove ? "approved" : "rejected";
    const formData = new FormData();
    formData.append("status", status);
    try {
      const res = await fetch(`${API_BASE}/api/admin/users/${uid}/approve`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        showToast(isApprove ? "账号已激活通过" : "账号已被拒绝");
        fetchAdminData();
      }
    } catch (e) {
      showToast("操作失败");
    }
  };

  const handleUpdateSystemConfig = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    if (adminConfig.default_api_key) formData.append("default_api_key", adminConfig.default_api_key);
    formData.append("default_base_url", adminConfig.default_base_url);
    formData.append("default_model", adminConfig.default_model);
    if (adminConfig.bing_api_key) formData.append("bing_api_key", adminConfig.bing_api_key);
    formData.append("agent_skills_prompt", adminConfig.agent_skills_prompt);
    formData.append("token_limit", adminConfig.token_limit);

    try {
      const res = await fetch(`${API_BASE}/api/admin/system-config`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        showToast("系统参数更新成功！");
        checkTokenUsage();
      } else {
        showToast("更新参数失败");
      }
    } catch (e) {
      showToast("网络连接失败");
    }
  };

  const handleClearAllData = async () => {
    if (!window.confirm("这会永久删除系统中所有用户的历史会话和日志，确定执行清理吗？")) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/clear-data`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message);
        fetchSessions();
        setCurrentSessionId(null);
        setSessionDetail(null);
        fetchAdminData();
        checkTokenUsage();
      }
    } catch (e) {
      showToast("一键清理失败");
    }
  };

  // --- 个人 API 专属设置与密码修改 ---
  const handleUpdatePersonalApi = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append("api_key", apiSettings.api_key);
    formData.append("base_url", apiSettings.base_url);
    formData.append("model", apiSettings.model);

    try {
      const res = await fetch(`${API_BASE}/api/auth/update-api-settings`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        showToast("个人专属 API 绑定成功！");
        setShowSettingsModal(false);
      } else {
        showToast("绑定失败，请检查参数");
      }
    } catch (e) {
      showToast("网络异常");
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append("old_password", passwordForm.old_password);
    formData.append("new_password", passwordForm.new_password);

    try {
      const res = await fetch(`${API_BASE}/api/auth/update-password`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        showToast("密码修改成功，请妥善保管新密码！");
        setPasswordForm({ old_password: "", new_password: "" });
      } else {
        const data = await res.json();
        showToast(data.detail || "旧密码输入错误");
      }
    } catch (e) {
      showToast("连接后端异常");
    }
  };

  // --- 如果没有 Token，显示登录注册界面 ---
  if (!token) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <img src="/cosco_logo.png" alt="COSCO SHIPPING" className="auth-logo" />
          <h2 className="auth-title">讲堂助手 Agent</h2>
          <p className="auth-subtitle">面向中远海运讲堂与汇报的专属 Agent 工具</p>
          
          <form className="auth-form" onSubmit={handleAuth}>
            <div className="form-group">
              <label className="form-label">用户名 (Username)</label>
              <input 
                type="text" 
                className="form-input" 
                required
                placeholder="请输入用户名"
                value={authForm.username}
                onChange={e => setAuthForm({ ...authForm, username: e.target.value })}
              />
            </div>
            
            <div className="form-group">
              <label className="form-label">密码 (Password)</label>
              <input 
                type="password" 
                className="form-input" 
                required
                placeholder="请输入密码"
                value={authForm.password}
                onChange={e => setAuthForm({ ...authForm, password: e.target.value })}
              />
            </div>
            
            {!isLogin && (
              <div className="form-group">
                <label className="form-label">所属部门 (Department)</label>
                <select 
                  className="form-select"
                  value={authForm.department}
                  onChange={e => setAuthForm({ ...authForm, department: e.target.value })}
                  required
                >
                  <option value="">-- 请选择部门 --</option>
                  <option value="总部管理部">总部管理部</option>
                  <option value="运营业务部">运营业务部</option>
                  <option value="集运事业部">集运事业部</option>
                  <option value="技术数字化部">技术数字化部</option>
                  <option value="绿色双碳发展部">绿色双碳发展部</option>
                  <option value="上海远洋公司">上海远洋公司</option>
                </select>
              </div>
            )}
            
            <button type="submit" className="auth-btn">
              {isLogin ? "登录系统" : "提交注册"}
            </button>
          </form>
          
          <div className="auth-switch">
            {isLogin ? (
              <>
                还没有账号？{" "}
                <span className="auth-link" onClick={() => { setIsLogin(false); setAuthForm({ username: "", password: "", department: "" }); }}>
                  立即注册
                </span>
              </>
            ) : (
              <>
                已有账号？{" "}
                <span className="auth-link" onClick={() => { setIsLogin(true); setAuthForm({ username: "", password: "", department: "" }); }}>
                  立即登录
                </span>
              </>
            )}
          </div>
        </div>
        
        {toast.show && (
          <div className="toast-container">
            <div className="toast">
              <Info size={16} />
              {toast.message}
            </div>
          </div>
        )}
      </div>
    );
  }

  // 获取当前查看的版本对象 (已移至顶部声明)

  return (
    <div className="app-layout" style={{ flexDirection: "column" }}>
      {/* 顶部 Token 警戒横条 */}
      {tokenAlert.triggered && (
        <div className="alert-banner">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <ShieldAlert size={16} />
            <span>
              <strong>警报 (Token Alert)：</strong> 系统当前累计消耗 Token 已达 <strong>{tokenAlert.total.toLocaleString()}</strong> 额度，已超出管理员设定的警戒阈值 <strong>{tokenAlert.limit.toLocaleString()}</strong>！
            </span>
          </div>
          <button className="alert-banner-btn" onClick={() => setShowAdminModal(true)}>前往审计</button>
        </div>
      )}

      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        
        {/* ==================== 1. 左侧导航栏 (Sidebar) ==================== */}
        <div className="sidebar">
          <div className="sidebar-header">
            <img src="/cosco_logo.png" alt="COSCO" className="sidebar-logo" />
            <div className="sidebar-title">
              讲堂助手
              <div style={{ fontSize: "9px", color: "var(--text-secondary)", fontWeight: "normal" }}>Agent Dashboard</div>
            </div>
          </div>
          
          <button className="sidebar-new-btn" onClick={handleNewSession}>
            <Plus size={16} />
            <span>新建讲堂会话</span>
          </button>
          
          <div className="sidebar-menu">
            <div className="menu-section-title">我的讲堂历史</div>
            {sessions.length === 0 ? (
              <div style={{ padding: "12px", fontSize: "12px", color: "var(--text-secondary)", textAlign: "center" }}>
                暂无历史讲堂
              </div>
            ) : (
              sessions.map(s => (
                <div 
                  key={s.id} 
                  className={`menu-item ${currentSessionId === s.id ? "active" : ""}`}
                  onClick={() => handleSelectSession(s.id)}
                >
                  <FileText size={14} style={{ marginRight: "8px", flexShrink: 0 }} />
                  <span className="menu-item-title">{s.title}</span>
                  <button className="menu-item-delete" onClick={(e) => handleDeleteSession(e, s.id)}>
                    <Trash2 size={13} />
                  </button>
                </div>
              ))
            )}
          </div>
          
          <div className="sidebar-footer">
            <div className="user-profile">
              <div className="user-avatar">
                {user?.username?.substring(0, 1).toUpperCase() || "U"}
              </div>
              <div className="user-info">
                <div className="user-name">{user?.username}</div>
                <div className="user-role">{user?.department}</div>
              </div>
            </div>
            
            <button className="footer-btn" onClick={() => setShowSettingsModal(true)}>
              <Settings size={13} />
              <span>修改账户密码</span>
            </button>
            
            {user?.role === "admin" && (
              <button className="footer-btn" style={{ color: "var(--cosco-blue)", fontWeight: "600" }} onClick={handleOpenAdmin}>
                <Database size={13} />
                <span>管理员控制台</span>
              </button>
            )}
            
            <button className="footer-btn" style={{ marginTop: "4px" }} onClick={handleLogout}>
              <LogOut size={13} />
              <span>退出系统</span>
            </button>
          </div>
        </div>

        {/* ==================== 2. 中间工作区 (Main Workspace) ==================== */}
        <div className="main-workspace">
          <div className="workspace-header">
            <h2 className="workspace-title">
              {currentSessionId ? (sessionDetail?.title || "讲堂详情") : "新建讲堂准备"}
            </h2>
            {isGenerating && (
              <div className="generating-pulse" style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px" }}>
                <RefreshCw size={12} className="animate-spin" />
                <span>{generatingInfo}</span>
              </div>
            )}
          </div>
          
          <div className="workspace-content">
            {/* 表单输入卡片 */}
            <div className="parameters-card">
              <div className="card-title">
                <Sparkles size={16} />
                <span>一键讲堂配置参数</span>
              </div>
              
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">姓名 <span style={{ color: '#ef4444' }}>*</span></label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={parameters.name} 
                    onChange={e => setParameters({ ...parameters, name: e.target.value })}
                  />
                </div>
                
                <div className="form-group">
                  <label className="form-label">所属部门 <span style={{ color: '#ef4444' }}>*</span></label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={parameters.department} 
                    onChange={e => setParameters({ ...parameters, department: e.target.value })}
                  />
                </div>
                
                <div className="form-group form-grid-full">
                  <label className="form-label">讲堂主题 (Topic) <span style={{ color: '#ef4444' }}>*</span></label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="例如: 航运业绿色低碳转型的现状与未来思考"
                    value={parameters.topic} 
                    onChange={e => setParameters({ ...parameters, topic: e.target.value })}
                    disabled={isGenerating}
                  />
                </div>

                {!currentSessionId && (
                  <div className="form-group form-grid-full">
                    <label className="form-label" style={{ marginBottom: "6px", display: "block" }}>推荐快捷 Prompt 预设风格（点击一键应用）：</label>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "8px" }}>
                      <div 
                        className="prompt-template-card"
                        style={{
                          padding: "10px",
                          border: "1px solid var(--border-color)",
                          borderRadius: "6px",
                          cursor: "pointer",
                          backgroundColor: "var(--bg-secondary)",
                          fontSize: "12px",
                          transition: "all 0.2s"
                        }}
                        onClick={() => handleApplyPromptTemplate("tech")}
                      >
                        <span style={{ fontWeight: "600", color: "var(--cosco-blue)", display: "block", marginBottom: "2px" }}>💻 8页技术分享 slides</span>
                        <span style={{ color: "var(--text-secondary)" }}>Cyberpunk主题 + 代码雨 Canvas FX</span>
                      </div>
                      <div 
                        className="prompt-template-card"
                        style={{
                          padding: "10px",
                          border: "1px solid var(--border-color)",
                          borderRadius: "6px",
                          cursor: "pointer",
                          backgroundColor: "var(--bg-secondary)",
                          fontSize: "12px",
                          transition: "all 0.2s"
                        }}
                        onClick={() => handleApplyPromptTemplate("pitch")}
                      >
                        <span style={{ fontWeight: "600", color: "var(--cosco-blue)", display: "block", marginBottom: "2px" }}>📈 投资人 Pitch Deck</span>
                        <span style={{ color: "var(--text-secondary)" }}>商业计划大纲转为 VC 汇报主题与模板</span>
                      </div>
                      <div 
                        className="prompt-template-card"
                        style={{
                          padding: "10px",
                          border: "1px solid var(--border-color)",
                          borderRadius: "6px",
                          cursor: "pointer",
                          backgroundColor: "var(--bg-secondary)",
                          fontSize: "12px",
                          transition: "all 0.2s"
                        }}
                        onClick={() => handleApplyPromptTemplate("xhs")}
                      >
                        <span style={{ fontWeight: "600", color: "var(--cosco-blue)", display: "block", marginBottom: "2px" }}>📸 小红书图文 (9张)</span>
                        <span style={{ color: "var(--text-secondary)" }}>小红书白底柔和风 + 3:4 比例布局</span>
                      </div>
                      <div 
                        className="prompt-template-card"
                        style={{
                          padding: "10px",
                          border: "1px solid var(--border-color)",
                          borderRadius: "6px",
                          cursor: "pointer",
                          backgroundColor: "var(--bg-secondary)",
                          fontSize: "12px",
                          transition: "all 0.2s"
                        }}
                        onClick={() => handleApplyPromptTemplate("presenter")}
                      >
                        <span style={{ fontWeight: "600", color: "var(--cosco-blue)", display: "block", marginBottom: "2px" }}>🎤 演讲者模式分享 (带逐字稿)</span>
                        <span style={{ color: "var(--text-secondary)" }}>极简白底主题 + 完整口语逐字稿提示</span>
                      </div>
                    </div>
                  </div>
                )}
                


                <div className="form-group form-grid-full">
                  <label className="form-label">核心必讲内容要点 (硬性指标/要求)</label>
                  <textarea 
                    className="form-input" 
                    style={{ height: "60px" }}
                    placeholder="请输入本场讲堂必须阐述的关键数据点或硬性要求 (例如: 必须提及集运航线运力提升 15%)"
                    value={parameters.key_points} 
                    onChange={e => setParameters({ ...parameters, key_points: e.target.value })}
                  />
                </div>

                {/* 文件拖拽/上传区域：新建会话时可上传，会话建立后变为只读徽章显示 */}
                <div className="form-group form-grid-full">
                  <label className="form-label">上传收集到的背景材料 (支持 PDF, Word, Excel, Txt)</label>
                  {!currentSessionId ? (
                    <>
                      <div 
                        className="file-dropzone"
                        onClick={() => fileInputRef.current.click()}
                        onDragOver={(e) => { e.preventDefault(); }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                            setSelectedFile(e.dataTransfer.files[0]);
                          }
                        }}
                      >
                        <Upload className="file-dropzone-icon" size={24} style={{ margin: "0 auto 8px auto" }} />
                        <span className="file-dropzone-text">
                          {selectedFile ? `✅ 已选: ${selectedFile.name}` : "点击或将文件拖拽至此处上传进行解析"}
                        </span>
                        <input 
                          type="file" 
                          ref={fileInputRef} 
                          style={{ display: "none" }} 
                          accept=".pdf,.docx,.xlsx,.xls,.txt,.md,.csv"
                          onChange={handleFileChange}
                        />
                      </div>
                      {selectedFile && (
                        <div className="file-selected-badge">
                          <FileUp size={14} />
                          <span>已选文件: {selectedFile.name} ({(selectedFile.size/1024).toFixed(1)} KB)</span>
                          <button style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontWeight: "600" }} onClick={(e) => { e.stopPropagation(); setSelectedFile(null); }}>[清除]</button>
                        </div>
                      )}
                    </>
                  ) : (
                    /* 会话已创建后：只读展示已上传的文件名，让用户始终知道当前会话用了哪份背景材料 */
                    (parameters.uploaded_files && parameters.uploaded_files.length > 0) ? (
                      <div className="file-selected-badge" style={{ opacity: 0.85, flexDirection: 'column', alignItems: 'flex-start', gap: 4, width: '100%', boxSizing: 'border-box' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'space-between', width: '100%' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <FileUp size={14} />
                            <span style={{ fontWeight: 600 }}>📎 已挂载背景材料附件:</span>
                          </div>
                          <button 
                            style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontWeight: "600", fontSize: '11px', padding: 0 }} 
                            onClick={async (e) => { 
                              e.stopPropagation(); 
                              if (window.confirm("确定要清除该讲堂的所有背景材料吗？")) {
                                const updated = { ...parameters, uploaded_files: [], references_text: "" };
                                setParameters(updated);
                                if (currentSessionId) {
                                  try {
                                    const updateFormData = new FormData();
                                    updateFormData.append("parameters_json", JSON.stringify(updated));
                                    const res = await fetch(`${API_BASE}/api/sessions/${currentSessionId}/update-parameters`, {
                                      method: "POST",
                                      headers: { "Authorization": `Bearer ${token}` },
                                      body: updateFormData
                                    });
                                    if (res.ok) {
                                      showToast("已清除所有背景材料，请重新生成 PPT 启用新配置");
                                    } else {
                                      showToast("同步清除失败");
                                    }
                                  } catch (err) {
                                    showToast("同步清除发生网络错误");
                                  }
                                }
                              }
                            }}
                          >
                            [清除全部]
                          </button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingLeft: 18, width: '100%' }}>
                          {parameters.uploaded_files.map((fname, idx) => (
                            <div key={idx} style={{ fontSize: '12px', color: 'var(--cosco-blue)', wordBreak: 'break-all' }}>
                              <strong>{fname}</strong>
                            </div>
                          ))}
                        </div>
                        {parameters.references_text && (
                          <div style={{ width: '100%', marginTop: 4 }}>
                            <div style={{ 
                              fontSize: '11px', color: 'var(--text-secondary)', 
                              background: 'var(--bg-primary)', padding: '6px 8px',
                              borderRadius: 4, lineHeight: 1.5,
                              maxHeight: '60px', overflow: 'hidden', width: '100%', boxSizing: 'border-box'
                            }}>
                              {parameters.references_text.slice(0, 180)}{parameters.references_text.length > 180 ? '…' : ''}
                            </div>
                            <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                              <button 
                                type="button"
                                style={{ background: 'none', border: 'none', color: 'var(--cosco-blue)', cursor: 'pointer', fontSize: '11px', padding: 0, textDecoration: 'underline' }}
                                onClick={() => setShowRefPreviewModal(true)}
                              >
                                🔍 预览解析文本
                              </button>
                              <button 
                                type="button"
                                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '11px', padding: 0, textDecoration: 'underline' }}
                                onClick={() => {
                                  const blob = new Blob([parameters.references_text], { type: 'text/plain;charset=utf-8' });
                                  const url = URL.createObjectURL(blob);
                                  const link = document.createElement('a');
                                  link.href = url;
                                  link.download = `references_${currentSessionId || 'export'}.txt`;
                                  link.click();
                                  URL.revokeObjectURL(url);
                                }}
                              >
                                ↓ 下载参考资料
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : selectedFile ? (
                      <div className="file-selected-badge" style={{ opacity: 0.7 }}>
                        <FileUp size={14} />
                        <span>📎 本次会话已附加背景材料: <strong>{selectedFile.name}</strong>（{(selectedFile.size/1024).toFixed(1)} KB）</span>
                      </div>
                    ) : parameters.references_text ? (
                      <div className="file-selected-badge" style={{ opacity: 0.85, flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <FileUp size={14} />
                          <span style={{ fontWeight: 600 }}>📎 本次会话已附加背景材料参考文本</span>
                        </div>
                        {/* 显示参考文本的前180字摘要，让用户确认内容是否正确 */}
                        <div style={{ 
                          fontSize: '11px', color: 'var(--text-secondary)', 
                          background: 'var(--bg-primary)', padding: '6px 8px',
                          borderRadius: 4, marginTop: 4, lineHeight: 1.5,
                          maxHeight: '60px', overflow: 'hidden'
                        }}>
                          {parameters.references_text.slice(0, 180)}{parameters.references_text.length > 180 ? '…' : ''}
                        </div>
                      </div>
                    ) : (
                      <div style={{ fontSize: "12px", color: "var(--text-secondary)", padding: "8px 0" }}>
                        未上传背景材料，Claude 将根据主题自主规划内容。
                      </div>
                    )
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label">选用幻灯片主题 (Theme)</label>
                  <select 
                    className="form-select"
                    value={parameters.theme}
                    onChange={e => handleThemeChange(e.target.value)}
                  >
                    {THEMES.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">选用完整 Deck 模板 (Template)</label>
                  <select 
                    className="form-select"
                    value={parameters.deckTemplate}
                    onChange={e => setParameters({ ...parameters, deckTemplate: e.target.value })}
                  >
                    {TEMPLATES.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                  {/* 模板预览/下载链接：用户可点击直接在新窗口预览模板 HTML */}
                  <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <a 
                      href={`${API_BASE}/static/html-ppt/templates/full-decks/${parameters.deckTemplate}/index.html`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ 
                        fontSize: '12px', color: 'var(--cosco-blue)',
                        display: 'flex', alignItems: 'center', gap: '4px',
                        textDecoration: 'none'
                      }}
                    >
                      <Info size={12} /> 预览模板效果
                    </a>
                    <a 
                      href={`${API_BASE}/static/html-ppt/templates/full-decks/${parameters.deckTemplate}/index.html`}
                      download={`${parameters.deckTemplate}.html`}
                      style={{ 
                        fontSize: '12px', color: 'var(--text-secondary)',
                        display: 'flex', alignItems: 'center', gap: '4px',
                        textDecoration: 'none'
                      }}
                    >
                      ↓ 下载模板 HTML
                    </a>
                  </div>
                </div>


                <div className="form-group form-grid-full">
                  <label className="form-label">背景 Canvas FX 特效 (Canvas FX)</label>
                  <select 
                    className="form-select"
                    value={parameters.canvasFx}
                    onChange={e => handleCanvasFxChange(e.target.value)}
                  >
                    {CANVAS_FXS.map(f => (
                      <option key={f} value={f}>{f === "无" ? "无 (静态纯色背景)" : f}</option>
                    ))}
                  </select>
                </div>
              </div>
              
              {(!currentSessionId || !sessionDetail?.versions || sessionDetail.versions.length === 0) && (
                <button 
                  className="auth-btn" 
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", marginTop: "20px" }}
                  onClick={() => handleGenerateSpeech(null)}
                  disabled={isGenerating}
                >
                  <Sparkles size={16} />
                  <span>一键构建 PPT & 演讲稿</span>
                </button>
              )}
            </div>
            
            {/* 聊天反馈区域 */}
            {currentSessionId && (
              <div className="chat-section">
                {/* 醒目的重新生成按钮 */}
                <div style={{ 
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "12px 20px",
                  borderBottom: "1px solid var(--border-color)",
                  backgroundColor: "var(--bg-secondary)"
                }}>
                  <div className="card-title" style={{ marginBottom: 0 }}>
                    <RefreshCw size={15} />
                    <span>版本迭代修改反馈</span>
                  </div>
                  <button
                    style={{
                      display: "flex", alignItems: "center", gap: "6px",
                      padding: "7px 16px", borderRadius: "8px",
                      background: isGenerating
                        ? "var(--bg-secondary)"
                        : "linear-gradient(135deg, var(--cosco-blue) 0%, #1a56b0 100%)",
                      color: isGenerating ? "var(--text-secondary)" : "#fff",
                      border: "none", cursor: isGenerating ? "not-allowed" : "pointer",
                      fontSize: "13px", fontWeight: 700,
                      boxShadow: isGenerating ? "none" : "0 2px 10px rgba(0,61,122,0.35)",
                      transition: "all 0.2s"
                    }}
                    onClick={() => handleGenerateSpeech(feedbackInput.trim() || null)}
                    disabled={isGenerating}
                  >
                    <RefreshCw size={14} />
                    重新生成 PPT
                  </button>
                </div>

                <div className="chat-history">
                  <div className="chat-bubble assistant">
                    <div className="chat-bubble-meta">讲堂助手 Agent</div>
                    这是当前的版本内容，如果您觉得不完全满意，请在下方提出具体修改意见，例如"把第一部分讲得更生动些"或"缩短第三页的数据分析部分"，我将立即为您调整！也可以直接点击右上角「重新生成 PPT」。
                  </div>
                  {sessionDetail?.versions?.map((v, idx) => v.user_feedback && (
                    <div key={v.id} style={{ display: "flex", flexDirection: "column" }}>
                      <div className="chat-bubble user">
                        <div className="chat-bubble-meta">我的反馈 (修改意见 v{idx + 1})</div>
                        {v.user_feedback}
                      </div>
                      <div className="chat-bubble assistant">
                        <div className="chat-bubble-meta">讲堂助手 Agent (迭代修正版)</div>
                        已为您重新生成并更新了右侧的演讲稿和 PPT 内容。
                      </div>
                    </div>
                  ))}
                </div>
                
                <div className="chat-input-container" style={{ flexDirection: "column", gap: "6px" }}>
                  {/* 展示当前已挂载的历史文件附件列表，给用户确定感 */}
                  {parameters.uploaded_files && parameters.uploaded_files.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '2px' }}>
                      {parameters.uploaded_files.map((fname, idx) => (
                        <div key={idx} className="file-selected-badge" style={{ fontSize: '11px', padding: '2px 8px', background: 'rgba(0,61,122,0.05)', border: '1px dashed rgba(0,61,122,0.2)', color: 'var(--cosco-blue)' }}>
                          <FileUp size={11} />
                          <span>已挂载材料: <strong>{fname}</strong></span>
                        </div>
                      ))}
                    </div>
                  )}
                  {/* 聊天区选中文件时的提示徽章 */}
                  {chatSelectedFile && (
                    <div className="file-selected-badge" style={{ fontSize: "12px" }}>
                      <FileUp size={13} />
                      <span>附加: <strong>{chatSelectedFile.name}</strong>（{(chatSelectedFile.size/1024).toFixed(1)} KB）— 生成时将追加至参考材料</span>
                      <button
                        style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontSize: "12px", fontWeight: 600, marginLeft: "auto" }}
                        onClick={() => setChatSelectedFile(null)}
                      >✕</button>
                    </div>
                  )}
                  <div style={{ display: "flex", gap: "6px", alignItems: "flex-end" }}>
                    {/* 文件附加按钮 */}
                    <button
                      title="追加上传新的参考文件（生成时将合并到参考材料中）"
                      style={{
                        flexShrink: 0, width: "36px", height: "36px",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        background: chatSelectedFile ? "rgba(0,61,122,0.1)" : "var(--bg-secondary)",
                        border: chatSelectedFile ? "1px solid var(--cosco-blue)" : "1px solid var(--border-color)",
                        borderRadius: "8px", cursor: "pointer",
                        color: chatSelectedFile ? "var(--cosco-blue)" : "var(--text-secondary)",
                        transition: "all 0.2s"
                      }}
                      onClick={() => chatFileInputRef.current.click()}
                      disabled={isGenerating}
                    >
                      <Upload size={15} />
                    </button>
                    <input
                      type="file"
                      ref={chatFileInputRef}
                      style={{ display: "none" }}
                      accept=".pdf,.docx,.xlsx,.xls,.txt,.md,.csv"
                      onChange={e => {
                        if (e.target.files && e.target.files[0]) {
                          setChatSelectedFile(e.target.files[0]);
                          showToast("已选择: " + e.target.files[0].name + "，点击重新生成时将追加至参考材料");
                        }
                      }}
                    />
                    <textarea 
                      className="chat-textarea" 
                      placeholder="请输入改进意见... 或直接点上方「重新生成 PPT」(Enter 发送)"
                      value={feedbackInput}
                      onChange={e => setFeedbackInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleGenerateSpeech(feedbackInput.trim() || null);
                        }
                      }}
                      disabled={isGenerating}
                    />
                    <button 
                      className="chat-send-btn"
                      onClick={() => handleGenerateSpeech(feedbackInput.trim() || null)}
                      disabled={isGenerating}
                    >
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ==================== 3. 右侧预览面板 (Artifacts Panel) ==================== */}
        <div className="artifacts-panel">
          <div className="artifacts-header">
            <div className="artifacts-tabs">
              <button 
                className={`artifact-tab ${activeTab === "speech" ? "active" : ""}`}
                onClick={() => setActiveTab("speech")}
              >
                演讲稿正文
              </button>
              <button 
                className={`artifact-tab ${activeTab === "ppt" ? "active" : ""}`}
                onClick={() => setActiveTab("ppt")}
                disabled={!currentVersion}
              >
                幻灯片 PPT
              </button>
            </div>
            
            {/* 版本切换栏 */}
            {sessionDetail && sessionDetail.versions.length > 0 && (
              <div className="artifact-version-selector">
                <button 
                  className="version-btn"
                  disabled={activeVersionIndex === 0}
                  onClick={() => setActiveVersionIndex(activeVersionIndex - 1)}
                >
                  <ChevronLeft size={12} />
                </button>
                <span className="version-label">Version {activeVersionIndex + 1}</span>
                <button 
                  className="version-btn"
                  disabled={activeVersionIndex === sessionDetail.versions.length - 1}
                  onClick={() => setActiveVersionIndex(activeVersionIndex + 1)}
                >
                  <ChevronRight size={12} />
                </button>
              </div>
            )}
          </div>
          
          <div className="artifacts-content">
            {/* 流式生成实时预览文本 */}
            {isGenerating && streamingText && activeTab === "speech" && (
              <div className="speech-markdown" style={{ padding: '20px', overflowY: 'auto', maxHeight: '100%', boxSizing: 'border-box' }}>
                {renderMarkdown(streamingText)}
              </div>
            )}
            
            {/* 非流式状态：正式演讲稿正文 */}
            {!isGenerating && activeTab === "speech" && (
              <div className="speech-markdown" style={{ padding: '20px', overflowY: 'auto', maxHeight: '100%', boxSizing: 'border-box' }}>
                {currentVersion ? (
                  renderMarkdown(currentVersion.speech_content)
                ) : (
                  <div style={{ textAlign: "center", color: "var(--text-secondary)", marginTop: "100px", fontSize: "14px" }}>
                    <Info size={32} style={{ margin: "0 auto 12px auto", display: "block" }} />
                    请在左侧配置参数并点击“一键生成演讲稿”。
                  </div>
                )}
              </div>
            )}
            
            {/* PPT 页面渲染 */}
            {activeTab === "ppt" && currentVersion && (
              <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
                {isGenerating && (
                  <div className="skeleton-card" style={{ flex: 1 }}>
                    <div className="skeleton-line" style={{ height: "24px", width: "60%" }}></div>
                    <div className="skeleton-line" style={{ height: "12px", width: "40%" }}></div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "20px" }}>
                      <div className="skeleton-line" style={{ height: "12px", width: "80%" }}></div>
                      <div className="skeleton-line" style={{ height: "12px", width: "85%" }}></div>
                      <div className="skeleton-line" style={{ height: "12px", width: "70%" }}></div>
                    </div>
                  </div>
                )}
                
                {!isGenerating && !currentVersion.slides_url && (
                  <div style={{ textAlign: "center", marginTop: "100px" }}>
                    <Presentation size={36} style={{ margin: "0 auto 16px auto", color: "var(--text-secondary)" }} />
                    <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "16px" }}>
                      未检测到生成的 HTML PPT，您可以点击下方按钮，由本地 Claude Code Agent 帮您规划并生成包含精美排版和演讲者模式的演示文稿。
                    </p>
                    <button className="auth-btn" style={{ width: "220px", margin: "0 auto" }} onClick={() => handleGenerateSpeech(null)}>
                      一键构建 PPT & 演讲稿
                    </button>
                  </div>
                )}
                
                {!isGenerating && currentVersion.slides_url && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px", flex: 1, height: "100%" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", backgroundColor: "var(--bg-secondary)", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--border-color)" }}>
                      <div style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                        💡 提示：点进预览区后按 <strong>S</strong> 键启动双屏提词器，按 <strong>F</strong> 键全屏，按 <strong>O</strong> 键进入总览。
                      </div>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button 
                          className="action-btn approve" 
                          style={{ fontSize: "12px", padding: "6px 12px" }}
                          onClick={() => window.open(`${API_BASE}${currentVersion.slides_url}`, "_blank")}
                        >
                          💻 独立窗口大屏放映
                        </button>
                        <button 
                          className="action-btn" 
                          style={{ fontSize: "12px", padding: "6px 12px", border: "1px solid var(--border-color)", backgroundColor: "#fff" }}
                          onClick={() => handleGenerateSpeech(null)}
                        >
                          🔄 重新构建 PPT
                        </button>
                      </div>
                    </div>

                    <div style={{ flex: 1, position: "relative", minHeight: "550px" }}>
                      <iframe
                        id="ppt-preview-iframe"
                        src={`${API_BASE}${currentVersion.slides_url}`}
                        style={{
                          width: "100%",
                          height: "100%",
                          minHeight: "550px",
                          border: "1px solid var(--border-color)",
                          borderRadius: "8px",
                          backgroundColor: "#1e1e2e",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
                        }}
                        allowFullScreen
                        title="COSCO SHIPPING PPT Preview"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* ==================== 4. 管理员控制台弹窗 ==================== */}
      {showAdminModal && (
        <div className="modal-backdrop" onClick={() => setShowAdminModal(false)}>
          <div className="admin-modal" onClick={e => e.stopPropagation()}>
            <div className="admin-header">
              <h3 className="admin-header-title">管理员综合配置与监控控制台</h3>
              <button className="admin-close" onClick={() => setShowAdminModal(false)}>[关闭]</button>
            </div>
            
            <div className="admin-body">
              <div className="admin-tabs">
                <button className={`admin-tab ${adminTab === "users" ? "active" : ""}`} onClick={() => setAdminTab("users")}>
                  用户注册审批
                </button>
                <button className={`admin-tab ${adminTab === "config" ? "active" : ""}`} onClick={() => setAdminTab("config")}>
                  清理 & 备份
                </button>
              </div>
              
              <div className="admin-content">
                {adminTab === "users" && (
                  <div>
                    <h4 style={{ fontSize: "14px", marginBottom: "14px" }}>待审批用户申请</h4>
                    {pendingUsers.length === 0 ? (
                      <p style={{ fontSize: "12px", color: "var(--text-secondary)" }}>暂无待审批的账号注册申请。</p>
                    ) : (
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>用户名</th>
                            <th>部门</th>
                            <th>状态</th>
                            <th>操作</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pendingUsers.map(u => (
                            <tr key={u.id}>
                              <td>{u.username}</td>
                              <td>{u.department}</td>
                              <td><span className="badge pending">待审批</span></td>
                              <td>
                                <button className="action-btn approve" onClick={() => handleApproveUser(u.id, true)}>同意注册</button>
                                <button className="action-btn reject" onClick={() => handleApproveUser(u.id, false)}>拒绝</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    
                    <h4 style={{ fontSize: "14px", marginTop: "24px", marginBottom: "14px" }}>系统所有用户列表</h4>
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>用户名</th>
                          <th>部门</th>
                          <th>角色</th>
                          <th>状态</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allUsers.map(u => (
                          <tr key={u.id}>
                            <td>{u.username}</td>
                            <td>{u.department}</td>
                            <td>{u.role === "admin" ? "管理员" : "普通员工"}</td>
                            <td>
                              <span className={`badge ${u.status}`}>
                                {u.status === "approved" ? "已启用" : u.status === "pending" ? "待审核" : "已拒绝"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                

                
                {adminTab === "config" && (
                  <div>
                    <h4 style={{ fontSize: "14px", marginBottom: "12px", color: "var(--cosco-red)" }}>高级维护操作</h4>
                    <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "20px" }}>
                      清理系统中的历史对话会释放本地数据库所占用的存储空间，提升 SQLite 在并发下的查询与写入效率。建议每隔几个月进行一次垃圾数据清理。
                    </p>
                    
                    <div style={{ padding: "20px", border: "1px solid #fca5a5", borderRadius: "8px", backgroundColor: "#fff5f5" }}>
                      <div style={{ display: "flex", gap: "10px", alignItems: "center", marginBottom: "14px" }}>
                        <AlertTriangle style={{ color: "var(--cosco-red)" }} size={20} />
                        <strong style={{ fontSize: "13px", color: "#991b1b" }}>数据清空警告</strong>
                      </div>
                      <p style={{ fontSize: "12px", color: "#7f1d1d", marginBottom: "14px" }}>
                        一键清空将永久性抹除整个系统的 sessions 表、conversation_versions 表和 token_logs 表。用户账号及系统核心 API 配置将得到保留。
                      </p>
                      <button className="auth-btn" style={{ backgroundColor: "var(--cosco-red)", width: "200px" }} onClick={handleClearAllData}>
                        一键清理历史对话数据
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 5. 个人 API 绑定与修改密码弹窗 ==================== */}
      {showSettingsModal && (
        <div className="modal-backdrop" onClick={() => setShowSettingsModal(false)}>
          <div className="settings-modal" onClick={e => e.stopPropagation()}>
            <div className="admin-header">
              <h3 className="admin-header-title">个人专属 API 绑定与安全设置</h3>
              <button className="admin-close" onClick={() => setShowSettingsModal(false)}>[关闭]</button>
            </div>
            
            <div style={{ padding: "24px" }}>
              {/* 改密表单 */}
              <form onSubmit={handleChangePassword} style={{ marginBottom: "24px", borderBottom: "1px solid var(--border-color)", paddingBottom: "24px" }}>
                <h4 style={{ fontSize: "13px", fontWeight: "600", marginBottom: "12px", color: "var(--cosco-blue)" }}>修改账户密码</h4>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">旧密码</label>
                    <input 
                      type="password" 
                      className="form-input" 
                      required
                      value={passwordForm.old_password}
                      onChange={e => setPasswordForm({ ...passwordForm, old_password: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">新密码</label>
                    <input 
                      type="password" 
                      className="form-input" 
                      required
                      value={passwordForm.new_password}
                      onChange={e => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                    />
                  </div>
                </div>
                <button type="submit" className="auth-btn" style={{ width: "120px" }}>修改密码</button>
              </form>

              {/* 已全面升级为免 Key 直连本地 Claude Code 运行模式 */}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 5. 背景材料预览弹窗 ==================== */}
      {showRefPreviewModal && (
        <div className="modal-backdrop" onClick={() => setShowRefPreviewModal(false)}>
          <div className="admin-modal" style={{ maxWidth: '750px', width: '90%' }} onClick={e => e.stopPropagation()}>
            <div className="admin-header">
              <h3 className="admin-header-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText size={18} />
                <span>已挂载参考背景材料原文</span>
              </h3>
              <button className="admin-close" onClick={() => setShowRefPreviewModal(false)}>[关闭]</button>
            </div>
            <div className="admin-body" style={{ padding: '20px' }}>
              <div style={{
                fontSize: '13px',
                color: 'var(--text-primary)',
                background: 'var(--bg-primary)',
                padding: '16px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                lineHeight: 1.6,
                maxHeight: '450px',
                overflowY: 'auto',
                whiteSpace: 'pre-wrap',
                fontFamily: 'monospace'
              }}>
                {parameters.references_text || "暂无参考文本内容"}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px', gap: '10px' }}>
                <button
                  type="button"
                  style={{
                    padding: '8px 16px', borderRadius: '6px', border: '1px solid var(--border-color)',
                    background: 'var(--bg-secondary)', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '13px'
                  }}
                  onClick={() => setShowRefPreviewModal(false)}
                >
                  关闭
                </button>
                <button
                  type="button"
                  style={{
                    padding: '8px 16px', borderRadius: '6px', border: 'none',
                    background: 'var(--cosco-blue)', color: '#fff', cursor: 'pointer', fontSize: '13px',
                    fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px'
                  }}
                  onClick={() => {
                    navigator.clipboard.writeText(parameters.references_text || "");
                    showToast("已成功复制参考文本至剪贴板");
                  }}
                >
                  <Copy size={14} />
                  一键复制
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 反馈提示 Toast */}
      {toast.show && (
        <div className="toast-container">
          <div className="toast">
            <Info size={16} />
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
