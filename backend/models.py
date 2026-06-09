from datetime import datetime
from typing import Optional, List
from sqlmodel import SQLModel, Field, Relationship

# 用户模型
class User(SQLModel, table=True):
    __tablename__ = "users"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    username: str = Field(unique=True, index=True, nullable=False)
    password_hash: str = Field(nullable=False)
    department: Optional[str] = Field(default=None)
    role: str = Field(default="user") # 'user' 或者是 'admin'
    status: str = Field(default="pending") # 'pending', 'approved', 'rejected'
    custom_api_settings: Optional[str] = Field(default=None) # 存储 JSON 格式的个人 API 配置 (key, base_url, model)
    created_at: datetime = Field(default_factory=datetime.utcnow)

# 会话模型
class Session(SQLModel, table=True):
    __tablename__ = "sessions"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", ondelete="CASCADE")
    title: str = Field(nullable=False)
    parameters: str = Field(nullable=False) # 存储 JSON 格式的输入参数（姓名、部门、主题、风格、受众等）
    created_at: datetime = Field(default_factory=datetime.utcnow)

# 会话的历史版本模型（保存每次与 Agent 互动的版本迭代）
class ConversationVersion(SQLModel, table=True):
    __tablename__ = "conversation_versions"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    session_id: int = Field(foreign_key="sessions.id", ondelete="CASCADE")
    version_number: int = Field(nullable=False) # 版本号 1, 2, 3...
    user_feedback: Optional[str] = Field(default=None) # 用户对上一版的反馈（第一版为空）
    speech_content: str = Field(nullable=False) # 演讲稿的 Markdown 内容
    ppt_content: Optional[str] = Field(default=None) # PPT 幻灯片结构的 JSON 串
    qa_content: Optional[str] = Field(default=None) # Q&A 问答及要点的 JSON 串
    parameters: Optional[str] = Field(default=None) # 保存每次迭代独立的 parameters 配置
    created_at: datetime = Field(default_factory=datetime.utcnow)

# 系统配置模型（管理默认 API Key, 警戒阈值, Agent 人设）
class SystemConfig(SQLModel, table=True):
    __tablename__ = "system_config"
    
    key: str = Field(primary_key=True)
    value: str = Field(nullable=False)

# Token 使用记录日志模型（用于用量统计及预警）
class TokenLog(SQLModel, table=True):
    __tablename__ = "token_logs"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: Optional[int] = Field(default=None, foreign_key="users.id", ondelete="SET NULL")
    model_name: str = Field(nullable=False)
    prompt_tokens: int = Field(default=0)
    completion_tokens: int = Field(default=0)
    total_tokens: int = Field(default=0)
    timestamp: datetime = Field(default_factory=datetime.utcnow)
