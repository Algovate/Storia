#!/bin/bash
#
# Storia 测试环境一键部署脚本
# 用于快速部署到 Ubuntu 服务器
#
# 使用方式:
#   chmod +x deploy.sh
#   ./deploy.sh
#

set -e

# 获取脚本所在目录
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# 获取项目根目录（脚本在 docker/ 目录下，所以上一级是根目录）
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
# Docker compose 文件路径（相对于项目根目录）
COMPOSE_FILE="$PROJECT_ROOT/docker/docker-compose.test.yml"

echo "=========================================="
echo "  Storia 测试环境部署脚本"
echo "=========================================="
echo ""

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 错误处理
error_exit() {
    echo -e "${RED}错误: $1${NC}" >&2
    exit 1
}

# 检查命令是否存在
check_command() {
    if ! command -v $1 &> /dev/null; then
        error_exit "未安装 $1，请先安装"
    fi
}

# 检查 Docker
echo "检查 Docker 环境..."
check_command docker
check_command docker

DOCKER_COMPOSE_CMD="docker compose"
if ! $DOCKER_COMPOSE_CMD version &> /dev/null; then
    # 尝试旧版本的 docker-compose
    if command -v docker-compose &> /dev/null; then
        DOCKER_COMPOSE_CMD="docker-compose"
    else
        error_exit "未找到 docker compose 或 docker-compose 命令"
    fi
fi

echo -e "${GREEN}✓ Docker 环境检查通过${NC}"
echo ""

# 检查环境变量文件
echo "检查环境变量配置..."
if [ ! -f .env ]; then
    if [ -f .env.example ]; then
        echo -e "${YELLOW}未找到 .env 文件，从 .env.example 创建...${NC}"
        cp .env.example .env
        echo -e "${YELLOW}请编辑 .env 文件，配置必需的环境变量（特别是 LLM_API_KEY）${NC}"
        echo -e "${YELLOW}编辑完成后，重新运行此脚本${NC}"
        exit 1
    else
        error_exit "未找到 .env 或 .env.example 文件"
    fi
fi

# 检查必需的环境变量
if ! grep -q "LLM_API_KEY=" .env || grep -q "LLM_API_KEY=$" .env || grep -q "^#.*LLM_API_KEY" .env; then
    echo -e "${YELLOW}警告: .env 文件中未配置 LLM_API_KEY${NC}"
    echo -e "${YELLOW}请编辑 .env 文件，配置 LLM_API_KEY 后重新运行${NC}"
    exit 1
fi

echo -e "${GREEN}✓ 环境变量配置检查通过${NC}"
echo ""

# 创建必要目录
echo "创建必要目录..."
mkdir -p data
mkdir -p public/images public/video public/audio public/exports
mkdir -p logs

# 设置权限
chmod -R 755 data public logs 2>/dev/null || true

echo -e "${GREEN}✓ 目录创建完成${NC}"
echo ""

# 切换到项目根目录
cd "$PROJECT_ROOT"

# 检查 docker-compose.test.yml 文件
if [ ! -f "$COMPOSE_FILE" ]; then
    error_exit "未找到 docker/docker-compose.test.yml 文件"
fi

# 构建镜像
echo "构建 Docker 镜像..."
echo "这可能需要几分钟时间，请耐心等待..."
if ! $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" build; then
    error_exit "Docker 镜像构建失败"
fi

echo -e "${GREEN}✓ Docker 镜像构建完成${NC}"
echo ""

# 停止旧容器（如果存在）
echo "停止旧容器（如果存在）..."
$DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" down 2>/dev/null || true

# 启动服务
echo "启动服务..."
if ! $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" up -d; then
    error_exit "服务启动失败"
fi

echo -e "${GREEN}✓ 服务启动成功${NC}"
echo ""

# 等待服务启动
echo "等待服务启动（10 秒）..."
sleep 10

# 检查容器状态
if ! $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" ps | grep -q "Up"; then
    echo -e "${YELLOW}警告: 容器可能未正常启动，请检查日志${NC}"
    echo "查看日志: $DOCKER_COMPOSE_CMD -f \"$COMPOSE_FILE\" logs app"
fi

# 初始化数据库
echo "初始化数据库..."
if $DOCKER_COMPOSE_CMD -f "$COMPOSE_FILE" exec -T app npx prisma db push > /dev/null 2>&1; then
    echo -e "${GREEN}✓ 数据库初始化完成${NC}"
else
    echo -e "${YELLOW}警告: 数据库初始化可能失败，请手动执行:${NC}"
    echo "  $DOCKER_COMPOSE_CMD -f \"$COMPOSE_FILE\" exec app npx prisma db push"
fi

echo ""

# 获取服务器 IP
SERVER_IP=$(hostname -I | awk '{print $1}' 2>/dev/null || echo "localhost")

# 显示部署信息
echo "=========================================="
echo -e "${GREEN}部署完成！${NC}"
echo "=========================================="
echo ""
echo "服务信息:"
echo "  - 容器名称: storia-test"
echo "  - 访问地址: http://${SERVER_IP}:3000"
echo "  - 本地访问: http://localhost:3000"
echo ""
echo "常用命令:"
echo "  查看日志:   $DOCKER_COMPOSE_CMD -f \"$COMPOSE_FILE\" logs -f app"
echo "  停止服务:   $DOCKER_COMPOSE_CMD -f \"$COMPOSE_FILE\" down"
echo "  重启服务:   $DOCKER_COMPOSE_CMD -f \"$COMPOSE_FILE\" restart app"
echo "  查看状态:   $DOCKER_COMPOSE_CMD -f \"$COMPOSE_FILE\" ps"
echo "  数据库管理: $DOCKER_COMPOSE_CMD -f \"$COMPOSE_FILE\" exec app npx prisma studio"
echo ""
