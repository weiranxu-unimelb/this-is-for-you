#!/bin/bash

# COSCO 讲堂助手 Agent - 一键启动脚本

# 捕获 Ctrl+C 信号，确保退出时同时关闭前后端服务
trap "echo -e '\n>>> 正在关闭服务...'; kill \$BACKEND_PID \$FRONTEND_PID 2>/dev/null; exit" SIGINT SIGTERM

echo "=================================================="
echo "    COSCO SHIPPING 讲堂助手 Agent 统一启动服务     "
echo "=================================================="

# 检查后端虚拟环境
if [ ! -d "backend/venv" ]; then
    echo "[ERROR] 未检测到 backend/venv 目录，请先执行环境配置。"
    exit 1
fi

# 启动后端
echo ">>> [1/2] 正在后台启动 Python FastAPI 后端服务 (端口: 8000)..."
cd backend
./venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 --reload > backend.log 2>&1 &
BACKEND_PID=$!
cd ..

# 启动前端
echo ">>> [2/2] 正在后台启动 Vite React 前端服务 (端口: 5173)..."
cd frontend
npm run dev -- --host 0.0.0.0 > frontend.log 2>&1 &
FRONTEND_PID=$!
cd ..

# 获取本机局域网 IP 地址
LAN_IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -n 1)

# 等待服务加载
sleep 2

echo "--------------------------------------------------"
echo ">>> 系统已就绪，请在浏览器中打开以下链接："
echo ">>> 本地网页客户端 (前端): http://localhost:5173"
if [ ! -z "$LAN_IP" ]; then
    echo ">>> 同局域网访问客户端: http://$LAN_IP:5173"
fi
echo ">>> 本地接口文档页 (后端): http://127.0.0.1:8000/docs"
if [ ! -z "$LAN_IP" ]; then
    echo ">>> 同局域网后端 API: http://$LAN_IP:8000"
fi
echo "--------------------------------------------------"
echo ">>> 默认管理员账号: admin / 密码: admin123"
echo ">>> 实时运行日志："
echo "    - 后端: tail -f backend/backend.log"
echo "    - 前端: tail -f frontend/frontend.log"
echo ">>> 停止运行：按下 Ctrl+C 键即可安全停止所有服务。"
echo "=================================================="

# 维持前台等待
wait $BACKEND_PID $FRONTEND_PID
