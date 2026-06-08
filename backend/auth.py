from datetime import datetime, timedelta
from typing import Optional
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordBearer
import jwt
from passlib.context import CryptContext
from sqlmodel import Session, select
from database import get_session
from models import User

# 密码加密上下文，采用 pbkdf2_sha256 算法，避免 bcrypt 在 Python 3.14 及其新库中的底层兼容性报错
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")

# 简单硬编码 JWT 配置（在实际生产中可从环境变量获取）
SECRET_KEY = "cosco_shipping_lecture_helper_agent_secret_key"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 600 # Token 有效期设长一点，方便内网使用

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/auth/login")

def hash_password(password: str) -> str:
    """生成密码的 pbkdf2_sha256 哈希"""
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """验证明文密码与哈希密码是否一致"""
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """生成 JWT Access Token"""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def get_current_user(request: Request, session: Session = Depends(get_session)) -> User:
    """FastAPI 依赖注入：获取当前已登录的用户信息 (兼容 Header 和 URL Query 中的 Token)"""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="登录凭证已失效，请重新登录",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    token = None
    # 1. 尝试从 Authorization Header 获取
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1]
        
    # 2. 如果没有，尝试从 URL Query Params 获取 (解决 EventSource SSE 无法自定义 Header 的痛点)
    if not token:
        token = request.query_params.get("token")
        
    if not token:
        raise credentials_exception
        
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except jwt.PyJWTError:
        raise credentials_exception
        
    user = session.exec(select(User).where(User.username == username)).first()
    if user is None:
        raise credentials_exception
        
    if user.status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"您的账号状态为 '{user.status}'。新注册用户需等待管理员审核通过后方可使用。"
        )
    return user

def get_admin_user(current_user: User = Depends(get_current_user)) -> User:
    """FastAPI 依赖注入：仅限管理员访问的权限检查"""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="该操作需要管理员权限"
        )
    return current_user
