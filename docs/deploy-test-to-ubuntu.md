# 将测试配置部署到 Ubuntu 服务器

本文档详细说明如何将 `docker-compose.test.yml` 部署到 Ubuntu 服务器上。

## 前置要求

### 服务器要求

- **操作系统**: Ubuntu 20.04+ / 22.04 LTS（推荐）
- **最低配置**:
  - CPU: 2 核
  - 内存: 4 GB
  - 磁盘: 50 GB
- **网络**: 需要能够访问互联网（拉取 Docker 镜像）

### 必需软件

- Docker 20.10+
- Docker Compose 2.0+
- Git（可选，用于克隆代码）

---

## 步骤 1: 准备服务器

### 1.1 更新系统

```bash
sudo apt-get update
sudo apt-get upgrade -y
```

### 1.2 安装 Docker

```bash
# 卸载旧版本（如果有）
sudo apt-get remove docker docker-engine docker.io containerd runc

# 安装依赖
sudo apt-get install -y \
    ca-certificates \
    curl \
    gnupg \
    lsb-release

# 添加 Docker 官方 GPG key
sudo mkdir -p /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg

# 设置仓库
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# 安装 Docker Engine
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# 验证安装
sudo docker --version
sudo docker compose version
```

### 1.3 配置 Docker（可选但推荐）

#### 添加用户到 docker 组（避免每次使用 sudo）

```bash
# 添加当前用户到 docker 组
sudo usermod -aG docker $USER

# 重新登录或执行以下命令使组权限生效
newgrp docker

# 验证（应该不需要 sudo）
docker --version
```

#### 配置 Docker 镜像加速器（国内服务器推荐）

```bash
sudo mkdir -p /etc/docker
sudo tee /etc/docker/daemon.json <<-'EOF'
{
  "registry-mirrors": [
    "https://hub-mirror.c.163.com",
    "https://mirror.baidubce.com"
  ]
}
EOF

sudo systemctl daemon-reload
sudo systemctl restart docker
```

### 1.4 配置防火墙（如果需要）

```bash
# 如果使用 UFW
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 3000/tcp  # 应用端口
sudo ufw enable
```

---

## 步骤 2: 传输代码到服务器

### 方法 1: 使用 Git（推荐）

```bash
# 在服务器上
cd ~
git clone <repository-url> storia
cd storia
```

### 方法 2: 使用 SCP

在**本地机器**执行：

```bash
# 打包代码（排除不必要的文件）
tar --exclude='node_modules' \
    --exclude='.next' \
    --exclude='data' \
    --exclude='public/images' \
    --exclude='public/video' \
    --exclude='public/audio' \
    --exclude='logs' \
    --exclude='.git' \
    -czf storia.tar.gz .

# 传输到服务器
scp storia.tar.gz user@server-ip:/home/user/

# 在服务器上解压
ssh user@server-ip
cd ~
tar -xzf storia.tar.gz -C storia
cd storia
rm ../storia.tar.gz
```

### 方法 3: 使用 rsync（推荐用于增量更新）

```bash
# 在本地执行
rsync -avz \
    --exclude 'node_modules' \
    --exclude '.next' \
    --exclude 'data' \
    --exclude 'public/images' \
    --exclude 'public/video' \
    --exclude 'public/audio' \
    --exclude 'logs' \
    --exclude '.git' \
    ./ user@server-ip:~/storia/
```

---

## 步骤 3: 配置环境变量

### 3.1 创建环境变量文件

```bash
cd ~/storia
cp .env.example .env
nano .env
```

### 3.2 配置必需的环境变量

至少需要配置：

```bash
# 数据库 URL（使用 SQLite，路径会自动挂载）
DATABASE_URL=file:/app/data/storia.db

# API 密钥（必需）
LLM_API_KEY=your-gemini-api-key

# 应用配置
NODE_ENV=production
PORT=3000
HOSTNAME=0.0.0.0

# 公网 URL（如果服务器有公网 IP）
PUBLIC_BASE_URL=http://your-server-ip:3000
# 或使用域名
# PUBLIC_BASE_URL=https://your-domain.com
```

### 3.3 可选环境变量

```bash
# 其他 API 密钥（可选）
VOLCENGINE_API_KEY=
VOLCENGINE_ARK_API_KEY=
VOLCENGINE_TTS_APPID=
VOLCENGINE_TTS_TOKEN=
SUNO_API_KEY=
```

---

## 步骤 4: 创建必要目录

```bash
cd ~/storia

# 创建数据目录
mkdir -p data
mkdir -p public/images public/video public/audio public/exports
mkdir -p logs

# 设置权限（确保 Docker 可以写入）
chmod -R 755 data public logs
```

---

## 步骤 5: 构建和启动

### 5.1 构建 Docker 镜像

```bash
docker compose -f docker-compose.test.yml build
```

**注意**: 如果遇到网络问题（镜像拉取失败），请确保已配置 Docker 镜像加速器（见步骤 1.3）。

### 5.2 启动服务

```bash
docker compose -f docker-compose.test.yml up -d
```

### 5.3 查看日志

```bash
# 查看实时日志
docker compose -f docker-compose.test.yml logs -f app

# 查看最近日志
docker compose -f docker-compose.test.yml logs --tail=100 app
```

### 5.4 初始化数据库

```bash
# 等待容器完全启动后（约 10-20 秒），初始化数据库
docker compose -f docker-compose.test.yml exec app npx prisma db push
```

---

## 步骤 6: 验证部署

### 6.1 检查容器状态

```bash
docker compose -f docker-compose.test.yml ps
```

应该看到 `storia-test` 容器状态为 `Up`。

### 6.2 检查健康状态

```bash
# 从服务器本地检查
curl http://localhost:3000/api/health

# 从外部检查（如果服务器有公网 IP）
curl http://your-server-ip:3000/api/health
```

### 6.3 访问应用

- 如果服务器有公网 IP: `http://your-server-ip:3000`
- 如果只在内网: `http://server-internal-ip:3000`
- 本地访问: `http://localhost:3000`

---

## 步骤 7: 设置自动启动（可选）

### 使用 systemd（推荐）

创建 systemd 服务文件：

```bash
sudo nano /etc/systemd/system/storia.service
```

内容：

```ini
[Unit]
Description=Storia Application
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/home/user/storia
ExecStart=/usr/bin/docker compose -f docker-compose.test.yml up -d
ExecStop=/usr/bin/docker compose -f docker-compose.test.yml down
TimeoutStartSec=0
User=user
Group=docker

[Install]
WantedBy=multi-user.target
```

**注意**: 将 `/home/user/storia` 和 `user` 替换为实际的路径和用户名。

启用服务：

```bash
sudo systemctl daemon-reload
sudo systemctl enable storia.service
sudo systemctl start storia.service
```

检查状态：

```bash
sudo systemctl status storia.service
```

---

## 常用命令

### 查看日志

```bash
# 实时日志
docker compose -f docker-compose.test.yml logs -f app

# 最近 100 行
docker compose -f docker-compose.test.yml logs --tail=100 app

# 所有服务日志
docker compose -f docker-compose.test.yml logs
```

### 重启服务

```bash
docker compose -f docker-compose.test.yml restart app
```

### 停止服务

```bash
docker compose -f docker-compose.test.yml down
```

### 停止并删除数据（谨慎！）

```bash
docker compose -f docker-compose.test.yml down -v
rm -rf data/
```

### 更新代码

```bash
# 如果使用 Git
cd ~/storia
git pull

# 重新构建并启动
docker compose -f docker-compose.test.yml up -d --build

# 如果有数据库迁移
docker compose -f docker-compose.test.yml exec app npx prisma db push
```

### 查看数据库（Prisma Studio）

```bash
docker compose -f docker-compose.test.yml exec app npx prisma studio
```

然后访问 `http://server-ip:5555`（需要端口转发）。

---

## 故障排查

### 问题 1: 端口被占用

```bash
# 检查端口占用
sudo netstat -tulpn | grep 3000
# 或
sudo ss -tulpn | grep 3000

# 如果 3000 端口被占用，修改 docker-compose.test.yml 中的端口映射
# 例如改为 3001:3000
```

### 问题 2: 权限问题

```bash
# 确保用户属于 docker 组
groups

# 如果不是，添加用户到 docker 组
sudo usermod -aG docker $USER
newgrp docker
```

### 问题 3: 磁盘空间不足

```bash
# 检查磁盘空间
df -h

# 清理 Docker 未使用的资源
docker system prune -a
```

### 问题 4: 容器无法启动

```bash
# 查看详细错误
docker compose -f docker-compose.test.yml logs app

# 检查环境变量
docker compose -f docker-compose.test.yml config

# 进入容器调试
docker compose -f docker-compose.test.yml exec app sh
```

### 问题 5: 数据库连接失败

```bash
# 检查数据库文件是否存在
ls -la data/

# 检查文件权限
ls -la data/storia.db

# 手动初始化数据库
docker compose -f docker-compose.test.yml exec app npx prisma db push
```

---

## 安全建议

### 1. 使用 Nginx 反向代理（生产环境推荐）

即使使用测试配置，也可以添加 Nginx 作为反向代理：

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 2. 配置防火墙

```bash
# 只开放必要端口
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP（如果使用 Nginx）
sudo ufw allow 443/tcp   # HTTPS（如果使用 SSL）
# 不要直接开放 3000 端口，使用 Nginx 反向代理
```

### 3. 定期备份

```bash
# 备份数据库和配置文件
tar -czf backup-$(date +%Y%m%d).tar.gz data/ .env config/
```

---

## 快速部署脚本

创建一个一键部署脚本 `deploy.sh`：

```bash
#!/bin/bash
set -e

echo "=== Storia 测试环境部署脚本 ==="

# 检查 Docker
if ! command -v docker &> /dev/null; then
    echo "错误: 未安装 Docker，请先安装 Docker"
    exit 1
fi

# 检查环境变量文件
if [ ! -f .env ]; then
    echo "创建 .env 文件..."
    cp .env.example .env
    echo "请编辑 .env 文件，配置必需的环境变量"
    exit 1
fi

# 创建目录
echo "创建必要目录..."
mkdir -p data public/images public/video public/audio public/exports logs
chmod -R 755 data public logs

# 构建镜像
echo "构建 Docker 镜像..."
docker compose -f docker-compose.test.yml build

# 启动服务
echo "启动服务..."
docker compose -f docker-compose.test.yml up -d

# 等待服务启动
echo "等待服务启动..."
sleep 10

# 初始化数据库
echo "初始化数据库..."
docker compose -f docker-compose.test.yml exec app npx prisma db push

echo "=== 部署完成 ==="
echo "应用运行在: http://$(hostname -I | awk '{print $1}'):3000"
echo "查看日志: docker compose -f docker-compose.test.yml logs -f app"
```

使用方式：

```bash
chmod +x deploy.sh
./deploy.sh
```

---

## 总结

部署到 Ubuntu 服务器的步骤：

1. ✅ 安装 Docker 和 Docker Compose
2. ✅ 传输代码到服务器
3. ✅ 配置环境变量（.env 文件）
4. ✅ 创建必要目录
5. ✅ 构建并启动容器
6. ✅ 初始化数据库
7. ✅ 验证部署

部署完成后，可以通过 `http://server-ip:3000` 访问应用。

---

**最后更新**: 2025-01-XX
