# Docker 配置文件

本目录包含所有 Docker 相关的配置文件。

## 文件说明

- **Dockerfile** - Docker 镜像构建文件
- **docker-compose.yml** - 生产环境配置（包含 PostgreSQL、Redis、Nginx）
- **docker-compose.test.yml** - 测试环境配置（仅应用 + SQLite）
- **docker-compose.haoju.test.yml** - 好剧工坊测试环境配置
- **nginx.conf** - Nginx 反向代理配置
- **deploy.sh** - 一键部署脚本
- **.dockerignore** - Docker 构建时忽略的文件列表

## 使用方法

### 生产环境

```bash
docker-compose -f docker/docker-compose.yml up -d --build
```

### 测试环境

```bash
docker-compose -f docker/docker-compose.test.yml up -d --build
```

### 一键部署

```bash
cd docker
chmod +x deploy.sh
./deploy.sh
```

## 注意事项

- 所有 `docker-compose` 命令都需要使用 `-f docker/` 前缀指定文件路径
- 构建上下文仍然是项目根目录（`.`），所以 Dockerfile 路径为 `docker/Dockerfile`
- 环境变量文件（`.env`）应放在项目根目录
