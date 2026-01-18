# 生产部署快速指南

本文档提供好剧工坊（Storia）的快速部署步骤。

## 前置要求

- Node.js 18+
- Docker 和 Docker Compose（推荐）或 PM2
- PostgreSQL 14+（生产环境）
- FFmpeg（已包含在 Docker 镜像中）
- 域名和 SSL 证书（生产环境推荐）

## 快速部署（Docker）

### 1. 准备环境变量

```bash
# 复制环境变量模板
cp .env.example .env.production

# 编辑并填入实际值
nano .env.production
```

**必需的环境变量**:
- `DATABASE_URL`: PostgreSQL 连接字符串
- `LLM_API_KEY`: Gemini API 密钥
- `AUTH_URL`: 应用的公网访问地址（用于登录回调，如 `https://your-domain.com`）

**重要提示**: 如果不设置 `AUTH_URL`，登录成功后可能会跳转到 `localhost`。请确保在生产环境中设置正确的公网URL。

### 2. 启动服务

**注意**：要启用 WebSocket，需要确保 Dockerfile 使用 WebSocket 服务器。检查 `Dockerfile` 的 CMD：

```dockerfile
# 应使用 WebSocket 服务器
CMD sh -c "npx prisma migrate deploy && npx tsx src/server/index.ts"
```

如果使用 `npm run start`，需要修改 `package.json` 添加 `start:ws` 脚本。

然后启动：

```bash
# 构建并启动所有服务
docker-compose up -d --build

# 查看日志（应看到 Socket.io 相关日志）
docker-compose logs -f app | grep Socket
```

### 3. 初始化数据库

```bash
# 等待数据库就绪后，执行迁移
docker-compose exec app npx prisma db push
docker-compose exec app npx prisma generate
```

### 4. 配置 SSL（生产环境）

```bash
# 使用 Let's Encrypt
sudo certbot --nginx -d your-domain.com

# 或手动配置 SSL 证书
mkdir -p ssl
# 将证书文件放入 ssl/ 目录
# cert.pem 和 key.pem
```

### 5. 验证部署

```bash
# 检查健康状态
curl http://localhost:3000/api/health

# 或通过浏览器访问
open http://localhost:3000
```

## 传统部署（不使用 Docker）

### 1. 安装系统依赖

```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install -y nodejs npm ffmpeg postgresql

# macOS
brew install node@18 ffmpeg postgresql@14
```

### 2. 配置数据库

```bash
# 创建数据库
sudo -u postgres psql
CREATE DATABASE storia;
CREATE USER storia WITH PASSWORD 'your-password';
GRANT ALL PRIVILEGES ON DATABASE storia TO storia;
\q
```

### 3. 配置应用

```bash
# 克隆代码
git clone <repo-url> /var/www/storia
cd /var/www/storia

# 安装依赖
npm ci --only=production

# 配置环境变量
cp .env.example .env
nano .env  # 编辑环境变量

# 更新数据库 URL
# DATABASE_URL="postgresql://storia:your-password@localhost:5432/storia"
```

### 4. 更新 Prisma Schema

编辑 `prisma/schema.prisma`:

```prisma
datasource db {
  provider = "postgresql"  // 从 sqlite 改为 postgresql
  url      = env("DATABASE_URL")
}
```

### 5. 构建和迁移

```bash
# 生成 Prisma Client
npx prisma generate

# 迁移数据库
npx prisma db push

# 构建应用
npm run build
```

### 6. 启动应用（使用 PM2）

**重要**：要启用 WebSocket 功能，需要修改 `ecosystem.config.js` 使用 WebSocket 服务器：

```javascript
module.exports = {
  apps: [{
    name: 'storia',
    script: 'npx',  // 改为 npx
    args: 'tsx src/server/index.ts',  // 使用 WebSocket 服务器
    cwd: '/var/www/storia',
    instances: 1,  // WebSocket 建议单实例
    exec_mode: 'fork',  // 使用 fork 模式
    // ... 其他配置
  }]
};
```

然后启动：

```bash
# 安装 PM2
npm install -g pm2

# 启动应用
pm2 start ecosystem.config.js

# 保存配置
pm2 save

# 设置开机自启
pm2 startup
```

**验证 WebSocket**：检查日志应显示 `> Socket.io server running on path: /api/socket`

### 7. 配置 Nginx

```bash
# 复制 Nginx 配置
sudo cp nginx.conf /etc/nginx/sites-available/storia
sudo ln -s /etc/nginx/sites-available/storia /etc/nginx/sites-enabled/

# 测试配置
sudo nginx -t

# 重载 Nginx
sudo systemctl reload nginx
```

## 部署检查清单

部署完成后，请确认以下项目：

- [ ] 应用可以正常启动
- [ ] 数据库连接成功
- [ ] 健康检查端点返回 200
- [ ] 静态资源可以正常访问
- [ ] WebSocket 连接正常
- [ ] SSL 证书配置正确（生产环境）
- [ ] 防火墙规则已设置
- [ ] 备份策略已配置

## 常见问题

### 端口冲突

如果 3000 端口被占用，修改 `docker-compose.yml` 或 `.env` 文件中的端口配置。

### 数据库连接失败

检查：
1. 数据库服务是否运行
2. 连接字符串是否正确
3. 防火墙是否允许连接

### WebSocket 连接失败

检查以下配置：

1. **Nginx 配置**：
   - 确保 `Upgrade` 和 `Connection` 头正确设置
   - `proxy_read_timeout` 设置足够大（建议 86400）
   - `/api/socket` 路径正确代理到应用服务器

2. **客户端配置**：
   - 默认情况下，Socket.io 客户端会自动使用当前页面的 origin 作为服务器地址
   - 如果遇到 404 错误，请在 `config/app.yaml` 中配置 `socket_url`：
     ```yaml
     server:
       socket_url: "https://your-domain.com"  # 或 "http://localhost:3000" (开发环境)
     ```
   - 注意：根据项目规则，配置逻辑应使用配置文件而非环境变量

### 登录后跳转到 localhost

如果登录成功后跳转到 `localhost`，请检查：

1. **设置 AUTH_URL 环境变量**：
   ```bash
   AUTH_URL="https://your-domain.com"
   ```
   必须设置为应用的公网访问地址，不能是 `localhost` 或 `127.0.0.1`

2. **重启应用**：
   ```bash
   docker-compose restart app
   # 或
   pm2 restart storia
   ```

3. **验证配置**：确保环境变量已正确加载

### 磁盘空间不足

定期清理生成的媒体文件：
```bash
# 清理 30 天前的文件
find public/images -type f -mtime +30 -delete
find public/video -type f -mtime +30 -delete
```

## 下一步

- 查看 [完整部署文档](./deployment.md) 了解更多细节
- 配置监控和日志系统
- 设置自动备份
- 优化性能

## 获取帮助

如遇问题，请查看：
- 项目 README
- GitHub Issues
- 团队文档

---

**最后更新**: 2025-01-XX
