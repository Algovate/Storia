# 临时测试部署指南

简化的测试部署配置，仅包含应用和 SQLite 数据库。

## 快速开始

### 1. 配置环境变量

```bash
# 复制环境变量模板（如果还没有）
cp .env.example .env

# 编辑 .env 文件，至少配置：
# - LLM_API_KEY (必需)
# - DATABASE_URL 可以不用配置，使用默认值
```

### 2. 启动测试环境

```bash
# 构建并启动
docker-compose -f docker/docker-compose.test.yml up -d --build

# 查看日志
docker-compose -f docker/docker-compose.test.yml logs -f app
```

### 3. 初始化数据库

```bash
# 等待容器启动后，初始化 SQLite 数据库
docker-compose -f docker/docker-compose.test.yml exec app npx prisma db push
```

### 4. 访问应用

打开浏览器访问: http://localhost:3000

## 配置说明

- **数据库**: SQLite（文件存储在 `./data/storia.db`）
- **端口**: 3000
- **持久化数据**:
  - SQLite 数据库: `./data/`
  - 生成的媒体文件: `./public/`
  - 日志文件: `./logs/`

## 常用命令

```bash
# 启动
docker-compose -f docker/docker-compose.test.yml up -d

# 停止
docker-compose -f docker/docker-compose.test.yml down

# 查看日志
docker-compose -f docker/docker-compose.test.yml logs -f app

# 重启
docker-compose -f docker/docker-compose.test.yml restart app

# 进入容器
docker-compose -f docker/docker-compose.test.yml exec app sh

# 查看数据库
docker-compose -f docker/docker-compose.test.yml exec app npx prisma studio
# 然后访问 http://localhost:5555
```

## 清理

```bash
# 停止并删除容器
docker-compose -f docker/docker-compose.test.yml down

# 删除数据（可选，会删除 SQLite 数据库）
rm -rf data/

# 删除生成的媒体文件（可选）
rm -rf public/images public/video public/audio
```

## 与生产配置的区别

此测试配置：
- ✅ 使用 SQLite（无需 PostgreSQL）
- ✅ 不包含 Redis
- ✅ 不包含 Nginx（直接访问应用端口）
- ✅ 简化配置，快速启动

生产配置请使用 `docker/docker-compose.yml`。
