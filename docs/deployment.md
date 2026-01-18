# 生产部署方案

本文档详细说明好剧工坊（Storia）的生产环境部署方案。

## 目录

- [架构设计](#架构设计)
- [环境要求](#环境要求)
- [部署方式](#部署方式)
  - [Docker 部署（推荐）](#docker-部署推荐)
  - [传统部署](#传统部署)
- [数据库迁移](#数据库迁移)
- [文件存储](#文件存储)
- [环境变量配置](#环境变量配置)
- [CI/CD 配置](#cicd-配置)
- [监控和日志](#监控和日志)
- [性能优化](#性能优化)
- [安全配置](#安全配置)
- [备份和恢复](#备份和恢复)
- [故障排查](#故障排查)

---

## 架构设计

### 推荐架构

```
┌─────────────────────────────────────────────────────────┐
│                    负载均衡器 (Nginx)                     │
│                    (HTTPS 终止)                          │
└────────────────────┬────────────────────────────────────┘
                     │
         ┌───────────┴───────────┐
         │                       │
    ┌────▼────┐             ┌────▼────┐
    │  Node 1 │             │  Node 2 │
    │ (主应用) │             │ (备用)   │
    └────┬────┘             └────┬────┘
         │                       │
         └───────────┬───────────┘
                     │
         ┌───────────┴───────────┐
         │                       │
    ┌────▼─────┐          ┌──────▼──────┐
    │PostgreSQL│          │ 对象存储     │
    │ 数据库   │          │ (S3/OSS)    │
    └──────────┘          └─────────────┘
```

### 组件说明

1. **负载均衡器**: Nginx 提供 HTTPS 终止、静态文件服务、反向代理
2. **应用服务器**: Node.js 运行 Next.js 应用和 WebSocket 服务
3. **数据库**: PostgreSQL（生产环境推荐，替代 SQLite）
4. **对象存储**: 用于存储生成的图像、视频、音频文件
5. **任务队列**（可选）: Redis + Bull 用于管理长时间运行的异步任务

---

## 环境要求

### 服务器配置

**最低配置**:
- CPU: 4 核
- 内存: 8 GB
- 磁盘: 100 GB SSD
- 网络: 100 Mbps

**推荐配置**:
- CPU: 8+ 核
- 内存: 16+ GB
- 磁盘: 500 GB+ SSD
- 网络: 1 Gbps

### 系统依赖

```bash
# Node.js 18+ (LTS)
node --version  # 应 >= 18.0.0

# FFmpeg (视频处理必需)
ffmpeg -version

# PostgreSQL 14+ (如果使用)
psql --version
```

### 软件安装

#### Ubuntu/Debian

```bash
# 安装 Node.js (使用 nvm)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
nvm install 18
nvm use 18

# 安装 FFmpeg
sudo apt-get update
sudo apt-get install -y ffmpeg

# 安装 PostgreSQL (可选)
sudo apt-get install -y postgresql postgresql-contrib
```

#### macOS

```bash
# 使用 Homebrew
brew install node@18 ffmpeg postgresql@14
```

---

## 部署方式

### Docker 部署（推荐）

Docker 部署提供了环境一致性、易于扩展和管理的优势。

#### 1. Dockerfile

创建 `Dockerfile`:

```dockerfile
# 使用官方 Node.js 运行时作为基础镜像
FROM node:18-slim

# 安装系统依赖 (FFmpeg)
RUN apt-get update && \
    apt-get install -y \
    ffmpeg \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# 设置工作目录
WORKDIR /app

# 复制 package 文件
COPY package*.json ./

# 安装依赖
RUN npm ci --only=production

# 复制项目文件
COPY . .

# 生成 Prisma Client
RUN npx prisma generate

# 构建 Next.js 应用
RUN npm run build

# 暴露端口
EXPOSE 3000

# 启动应用
CMD ["npm", "start"]
```

#### 2. Docker Compose

创建 `docker-compose.yml`:

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://storia:${DB_PASSWORD}@db:5432/storia
      - LLM_API_KEY=${LLM_API_KEY}
      # ... 其他环境变量
    volumes:
      - ./public:/app/public
      - ./logs:/app/logs
    depends_on:
      - db
      - redis
    restart: unless-stopped
    networks:
      - storia-network

  db:
    image: postgres:14-alpine
    environment:
      - POSTGRES_USER=storia
      - POSTGRES_PASSWORD=${DB_PASSWORD}
      - POSTGRES_DB=storia
    volumes:
      - postgres-data:/var/lib/postgresql/data
    restart: unless-stopped
    networks:
      - storia-network

  redis:
    image: redis:7-alpine
    volumes:
      - redis-data:/data
    restart: unless-stopped
    networks:
      - storia-network

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./ssl:/etc/nginx/ssl:ro
      - ./public:/var/www/storia/public:ro
    depends_on:
      - app
    restart: unless-stopped
    networks:
      - storia-network

volumes:
  postgres-data:
  redis-data:

networks:
  storia-network:
    driver: bridge
```

#### 3. Nginx 配置

创建 `nginx.conf`:

```nginx
events {
    worker_connections 1024;
}

http {
    upstream app {
        server app:3000;
    }

    # 文件上传大小限制
    client_max_body_size 500M;

    server {
        listen 80;
        server_name your-domain.com;
        
        # 重定向到 HTTPS
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name your-domain.com;

        ssl_certificate /etc/nginx/ssl/cert.pem;
        ssl_certificate_key /etc/nginx/ssl/key.pem;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers HIGH:!aNULL:!MD5;

        # 静态文件服务
        location /_next/static {
            alias /var/www/storia/public/_next/static;
            expires 365d;
            add_header Cache-Control "public, immutable";
        }

        location /images {
            alias /var/www/storia/public/images;
            expires 30d;
            add_header Cache-Control "public";
        }

        location /video {
            alias /var/www/storia/public/video;
            expires 7d;
            add_header Cache-Control "public";
        }

        location /audio {
            alias /var/www/storia/public/audio;
            expires 7d;
            add_header Cache-Control "public";
        }

        # WebSocket 代理
        location /api/socket {
            proxy_pass http://app;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_read_timeout 86400;
        }

        # API 和 Next.js 路由
        location / {
            proxy_pass http://app;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_read_timeout 300s;
        }
    }
}
```

#### 4. 部署步骤

```bash
# 1. 创建环境变量文件
cp .env.example .env.production
# 编辑 .env.production，填入所有必需的环境变量

# 2. 构建和启动
docker-compose up -d --build

# 3. 初始化数据库
docker-compose exec app npx prisma db push

# 4. 查看日志
docker-compose logs -f app
```

---

### 传统部署

如果不使用 Docker，可以按照以下步骤部署：

#### 1. 准备服务器

```bash
# 1. 克隆代码
git clone <repository-url> /var/www/storia
cd /var/www/storia

# 2. 安装依赖
npm ci --only=production

# 3. 生成 Prisma Client
npx prisma generate

# 4. 构建应用
npm run build
```

#### 2. 配置进程管理 (PM2)

创建 `ecosystem.config.js`:

```javascript
module.exports = {
  apps: [{
    name: 'storia',
    script: 'npm',
    args: 'start',
    cwd: '/var/www/storia',
    instances: 2,
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: './logs/pm2-error.log',
    out_file: './logs/pm2-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    autorestart: true,
    max_memory_restart: '1G'
  }]
};
```

启动应用:

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup  # 设置开机自启
```

#### 3. 配置 Nginx

参考上面的 Nginx 配置，将 `proxy_pass http://app` 改为 `proxy_pass http://localhost:3000`。

---

## 数据库迁移

### 从 SQLite 迁移到 PostgreSQL

#### 1. 安装 PostgreSQL

```bash
# Ubuntu/Debian
sudo apt-get install postgresql postgresql-contrib

# macOS
brew install postgresql@14
```

#### 2. 创建数据库

```bash
sudo -u postgres psql
CREATE DATABASE storia;
CREATE USER storia WITH PASSWORD 'your-secure-password';
GRANT ALL PRIVILEGES ON DATABASE storia TO storia;
\q
```

#### 3. 更新 Prisma Schema

编辑 `prisma/schema.prisma`:

```prisma
datasource db {
  provider = "postgresql"  // 从 "sqlite" 改为 "postgresql"
  url      = env("DATABASE_URL")
}
```

#### 4. 更新环境变量

```bash
# 在 .env 中设置
DATABASE_URL="postgresql://storia:your-secure-password@localhost:5432/storia"
```

#### 5. 迁移数据（如果有现有 SQLite 数据）

如果已有 SQLite 数据库，需要导出并导入：

```bash
# 方法 1: 使用 Prisma Migrate (推荐)
npx prisma migrate dev --name init

# 方法 2: 手动迁移 (如果已有数据)
# 导出 SQLite 数据
sqlite3 prisma/dev.db .dump > dump.sql

# 转换并导入到 PostgreSQL (需要手动调整 SQL 语法)
# 注意：SQLite 和 PostgreSQL 语法不完全兼容，可能需要手动调整
```

#### 6. 生成新客户端

```bash
npx prisma generate
npx prisma db push
```

---

## 文件存储

### 方案 1: 本地存储（适合小规模）

文件存储在服务器的 `public/` 目录下。需要确保：

1. **磁盘空间充足**: 视频和图像文件占用空间大
2. **定期清理**: 实现自动清理策略
3. **备份**: 定期备份 `public/` 目录

```bash
# 设置目录权限
chmod -R 755 /var/www/storia/public
chown -R www-data:www-data /var/www/storia/public
```

### 方案 2: 对象存储（推荐生产环境）

使用 AWS S3、阿里云 OSS 或类似服务。

#### 配置示例（阿里云 OSS）

1. 安装 SDK:

```bash
npm install ali-oss
```

2. 创建存储适配器:

```typescript
// src/lib/storage/ossAdapter.ts
import OSS from 'ali-oss';

const client = new OSS({
  region: process.env.OSS_REGION,
  accessKeyId: process.env.OSS_ACCESS_KEY_ID,
  accessKeySecret: process.env.OSS_ACCESS_KEY_SECRET,
  bucket: process.env.OSS_BUCKET,
});

export async function uploadFile(key: string, buffer: Buffer): Promise<string> {
  const result = await client.put(key, buffer);
  return result.url;
}
```

3. 更新配置:

在 `config/app.yaml` 中添加存储配置:

```yaml
storage:
  type: "oss"  # "local" 或 "oss"
  oss:
    region: "oss-cn-hangzhou"
    bucket: "storia-prod"
```

### 方案 3: 混合存储

- 热数据（最近生成）: 本地存储
- 冷数据（历史数据）: 对象存储

---

## 环境变量配置

创建 `.env.production` 文件:

```bash
# 数据库
DATABASE_URL="postgresql://storia:password@localhost:5432/storia"

# API 密钥 (必需)
LLM_API_KEY="your-gemini-api-key"

# 可选服务
VOLCENGINE_API_KEY="your-volcengine-key"
VOLCENGINE_ARK_API_KEY="your-ark-key"
VOLCENGINE_TTS_APPID="your-tts-appid"
VOLCENGINE_TTS_TOKEN="your-tts-token"
SUNO_API_KEY="your-suno-key"

# 应用配置
NODE_ENV=production
PORT=3000
HOSTNAME=0.0.0.0

# 公网 URL (用于回调和 Webhook)
PUBLIC_BASE_URL="https://your-domain.com"

# NextAuth 认证 URL (必需，用于登录回调)
# 必须设置为应用的公网访问地址，否则登录后会跳转到 localhost
# 如果未设置，会尝试使用 PUBLIC_BASE_URL，但建议显式设置
AUTH_URL="https://your-domain.com"

# 存储配置 (如果使用 OSS)
OSS_REGION="oss-cn-hangzhou"
OSS_ACCESS_KEY_ID="your-key-id"
OSS_ACCESS_KEY_SECRET="your-secret"
OSS_BUCKET="storia-prod"
```

**安全提示**:
- 永远不要将 `.env` 文件提交到 Git
- 使用密钥管理服务（如 AWS Secrets Manager）存储敏感信息
- 定期轮换 API 密钥

---

## CI/CD 配置

### GitHub Actions 示例

创建 `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Production

on:
  push:
    branches:
      - main

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm test

      - name: Build application
        run: npm run build
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}

      - name: Deploy to server
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.HOST }}
          username: ${{ secrets.USERNAME }}
          key: ${{ secrets.SSH_KEY }}
          script: |
            cd /var/www/storia
            git pull origin main
            npm ci --only=production
            npx prisma generate
            npx prisma db push
            npm run build
            pm2 restart storia
```

---

## 监控和日志

### 日志配置

应用已配置 Winston 日志系统，日志文件位于 `logs/` 目录。

生产环境建议:

1. **集中式日志**: 使用 ELK Stack、Loki 或类似服务
2. **日志轮转**: 已配置 `winston-daily-rotate-file`
3. **错误追踪**: 集成 Sentry

```bash
# 查看日志
tail -f logs/combined.log
tail -f logs/error.log
```

### 监控指标

建议监控以下指标:

1. **应用指标**:
   - 请求响应时间
   - 错误率
   - 并发连接数
   - WebSocket 连接数

2. **系统指标**:
   - CPU 使用率
   - 内存使用率
   - 磁盘使用率
   - 网络流量

3. **业务指标**:
   - 异步任务队列长度
   - 任务完成率
   - 任务失败率

### 健康检查

创建健康检查端点:

```typescript
// src/app/api/health/route.ts
export async function GET() {
  return Response.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
}
```

在 Nginx 中配置:

```nginx
location /health {
    proxy_pass http://app/api/health;
    access_log off;
}
```

---

## 性能优化

### 1. 应用层优化

- **启用压缩**: 在 Nginx 中启用 gzip
- **静态资源 CDN**: 将静态资源部署到 CDN
- **数据库索引**: 确保常用查询字段有索引
- **连接池**: 配置 Prisma 连接池

```typescript
// prisma/schema.prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  // 连接池配置
  connection_limit = 10
}
```

### 2. 异步任务优化

- **任务队列**: 使用 Redis + Bull 管理长时间任务
- **并发控制**: 限制同时运行的 AI 生成任务数量
- **超时处理**: 为长时间运行的任务设置超时

### 3. 缓存策略

- **API 响应缓存**: 对频繁查询的数据进行缓存
- **静态资源缓存**: 配置适当的缓存头

---

## 安全配置

### 1. HTTPS

使用 Let's Encrypt 获取免费 SSL 证书:

```bash
sudo apt-get install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

### 2. 防火墙

```bash
# 只允许必要端口
sudo ufw allow 22/tcp   # SSH
sudo ufw allow 80/tcp   # HTTP
sudo ufw allow 443/tcp  # HTTPS
sudo ufw enable
```

### 3. API 速率限制

在 Nginx 中配置:

```nginx
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;

location /api {
    limit_req zone=api_limit burst=20;
    proxy_pass http://app;
}
```

### 4. CORS 配置

更新 `config/app.yaml`:

```yaml
server:
  cors_origin: "https://your-domain.com"  # 不要使用 "*"
```

---

## 备份和恢复

### 数据库备份

```bash
# 每日备份脚本
#!/bin/bash
BACKUP_DIR="/var/backups/storia"
DATE=$(date +%Y%m%d_%H%M%S)
pg_dump -U storia storia > "$BACKUP_DIR/db_$DATE.sql"

# 保留最近 30 天的备份
find $BACKUP_DIR -name "db_*.sql" -mtime +30 -delete
```

### 文件备份

```bash
# 备份 public 目录
tar -czf "/var/backups/storia/files_$DATE.tar.gz" /var/www/storia/public
```

### 恢复

```bash
# 恢复数据库
psql -U storia storia < /var/backups/storia/db_20240101_120000.sql

# 恢复文件
tar -xzf /var/backups/storia/files_20240101_120000.tar.gz -C /
```

---

## 故障排查

### 常见问题

1. **应用无法启动**
   ```bash
   # 检查日志
   docker-compose logs app
   # 或
   pm2 logs storia
   ```

2. **数据库连接失败**
   ```bash
   # 检查数据库状态
   sudo systemctl status postgresql
   # 测试连接
   psql -U storia -d storia -h localhost
   ```

3. **WebSocket 连接失败**
   - 检查 Nginx 配置中的 WebSocket 代理设置
   - 确认防火墙允许 WebSocket 升级

4. **FFmpeg 错误**
   ```bash
   # 检查 FFmpeg 安装
   ffmpeg -version
   # 检查路径权限
   ls -la /usr/bin/ffmpeg
   ```

5. **磁盘空间不足**
   ```bash
   # 检查磁盘使用
   df -h
   # 清理旧文件
   find /var/www/storia/public -type f -mtime +30 -delete
   ```

### 性能问题诊断

```bash
# 检查 Node.js 进程
pm2 monit

# 检查数据库性能
psql -U storia -d storia -c "SELECT * FROM pg_stat_activity;"

# 检查网络连接
netstat -an | grep 3000
```

---

## 部署检查清单

部署前请确认:

- [ ] 所有环境变量已配置
- [ ] 数据库已创建并迁移
- [ ] SSL 证书已配置
- [ ] 防火墙规则已设置
- [ ] 备份策略已实施
- [ ] 监控和日志已配置
- [ ] 健康检查端点可用
- [ ] 静态资源路径正确
- [ ] WebSocket 代理配置正确
- [ ] 文件存储有足够空间或已配置对象存储

---

## 联系和支持

如有部署问题，请参考:
- 项目 README
- GitHub Issues
- 团队文档

---

**最后更新**: 2025-01-XX
**维护者**: Storia 开发团队
