import os
from sqlmodel import SQLModel, create_engine, Session as SQLSession
from sqlalchemy import text

# SQLite 数据库文件存放在 backend 目录下
DATABASE_URL = "sqlite:///./lecture_helper.db"

# 创建数据库引擎，设置 check_same_thread=False 允许在多线程 (FastAPI 异步环境) 下共享连接
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False, "timeout": 30},
    echo=False
)

# 初始化数据库结构并开启 WAL 模式以支持高并发
def init_db():
    SQLModel.metadata.create_all(engine)
    
    # 开启 WAL (Write-Ahead Logging) 模式
    # WAL 模式可以极大地提升 SQLite 的并发写入性能，减少“Database is locked”发生概率
    with engine.connect() as conn:
        conn.execute(text("PRAGMA journal_mode=WAL;"))
        conn.commit()

# 获取数据库会话的依赖项
def get_session():
    with SQLSession(engine) as session:
        yield session
