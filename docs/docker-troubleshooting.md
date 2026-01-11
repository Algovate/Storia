# Docker 网络超时故障排查

即使配置了镜像加速器，仍可能遇到网络超时问题。本文档提供故障排查步骤。

## 快速解决方案

### 1. 重试操作

网络问题可能是暂时的，先重试：

```bash
# 清理失败的镜像拉取
docker system prune -f

# 重新尝试
docker-compose up -d --build
```

### 2. 单独拉取镜像

分别拉取各个镜像，找出问题所在：

```bash
# 测试各个镜像的拉取
docker pull node:18-slim
docker pull postgres:14-alpine
docker pull redis:7-alpine
docker pull nginx:alpine
```

如果某个镜像拉取失败，可以尝试：
- 等待几分钟后重试
- 切换到其他镜像源
- 使用不同的镜像标签

### 3. 检查网络连接

```bash
# 测试到镜像源的连接
curl -I https://docker.mirrors.ustc.edu.cn
curl -I https://hub-mirror.c.163.com
curl -I https://mirror.baidubce.com

# 测试到 Docker Hub
curl -I https://registry-1.docker.io
```

### 4. 尝试不同的镜像源

如果当前镜像源不可用，可以临时切换到其他源：

1. **更新 Docker Desktop 配置**
   - Settings > Docker Engine
   - 尝试只保留一个镜像源：

```json
{
  "registry-mirrors": [
    "https://mirror.baidubce.com"
  ]
}
```

2. **重启 Docker Desktop**

3. **重试**

## 替代方案

### 方案 1: 使用国内镜像仓库

对于常用的基础镜像，可以使用国内镜像仓库的完整路径：

#### 修改 docker-compose.yml

对于 `nginx` 服务，可以临时使用国内镜像：

```yaml
nginx:
  image: registry.cn-hangzhou.aliyuncs.com/acs/nginx:latest
  # 或使用其他国内镜像
  # image: docker.mirrors.ustc.edu.cn/library/nginx:alpine
```

**注意**：这种方法需要为每个服务单独配置，不推荐长期使用。

### 方案 2: 使用代理（如果有）

如果公司或本地有代理：

1. **配置 Docker 代理**
   - Docker Desktop > Settings > Resources > Proxies
   - 配置 HTTP/HTTPS 代理

2. **或通过环境变量**

```bash
export HTTP_PROXY=http://proxy.example.com:8080
export HTTPS_PROXY=http://proxy.example.com:8080
export NO_PROXY=localhost,127.0.0.1

docker-compose up -d --build
```

### 方案 3: 离线安装（适用于生产环境）

如果网络环境非常不稳定，可以考虑：

1. **在有网络的环境预拉取镜像**
2. **导出镜像**
3. **在目标服务器导入镜像**

```bash
# 在有网络的环境
docker pull node:18-slim
docker pull postgres:14-alpine
docker pull redis:7-alpine
docker pull nginx:alpine

# 导出镜像
docker save -o images.tar node:18-slim postgres:14-alpine redis:7-alpine nginx:alpine

# 传输到目标服务器后
docker load -i images.tar
```

## 分步部署策略

如果一次性部署失败，可以分步骤进行：

### 步骤 1: 先拉取基础镜像

```bash
# 等待网络恢复后，逐个拉取
docker pull postgres:14-alpine
docker pull redis:7-alpine
docker pull nginx:alpine
```

### 步骤 2: 构建应用镜像

```bash
# 只构建应用镜像（不需要拉取外部镜像）
docker-compose build app
```

### 步骤 3: 启动服务

```bash
# 所有镜像就绪后，启动服务
docker-compose up -d
```

## 临时解决方案：最小化部署

如果急需运行，可以先启动核心服务，Nginx 可以稍后配置：

### 修改 docker-compose.yml（临时）

注释掉 Nginx 服务，直接访问应用端口：

```yaml
# 临时注释 nginx 服务
# nginx:
#   image: nginx:alpine
#   ...
```

然后：

```bash
# 启动核心服务
docker-compose up -d db redis app

# 直接访问应用（不通过 Nginx）
# http://localhost:3000
```

**注意**：这只是临时方案，生产环境仍需配置 Nginx。

## 检查 Docker 日志

```bash
# 查看 Docker 守护进程日志
# macOS
tail -f ~/Library/Containers/com.docker.docker/Data/log/host/Docker.log

# Linux
journalctl -u docker.service -f
```

## 常见错误和解决方案

### 错误: "net/http: request canceled while waiting for connection"

**原因**: 网络连接超时

**解决方案**:
1. 检查网络连接
2. 重试操作
3. 更换镜像源
4. 等待网络恢复

### 错误: "TLS handshake timeout"

**原因**: SSL/TLS 握手超时

**解决方案**:
1. 检查系统时间是否正确
2. 尝试使用 HTTP 镜像源（不推荐，不安全）
3. 检查防火墙设置

### 错误: "connection reset by peer"

**原因**: 连接被重置

**解决方案**:
1. 检查网络稳定性
2. 重试操作
3. 更换镜像源

## 推荐配置（针对中国大陆网络）

如果经常遇到网络问题，建议：

1. **使用阿里云专属加速器**（需要登录，但通常最稳定）
   - 访问：https://cr.console.aliyun.com/cn-hangzhou/instances/mirrors
   - 获取专属地址并配置

2. **配置多个镜像源**（当前已配置）
   - Docker 会自动尝试多个源

3. **在网络较好的时间段操作**
   - 避开网络高峰期
   - 使用稳定的网络环境（如企业网络）

4. **考虑使用 VPN 或代理**（如果允许）

## 生产环境建议

对于生产环境部署：

1. **预拉取镜像**：在 CI/CD 流程中提前拉取镜像
2. **使用私有镜像仓库**：搭建或使用企业内部的镜像仓库
3. **镜像缓存策略**：在部署服务器上缓存常用镜像
4. **监控网络状况**：监控镜像拉取成功率

---

**当前状态检查命令：**

```bash
# 检查 Docker 状态
docker info

# 检查已拉取的镜像
docker images

# 检查运行中的容器
docker ps -a

# 重试部署
docker-compose up -d --build
```
