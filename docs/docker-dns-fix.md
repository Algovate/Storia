# Docker DNS 解析问题解决方案

如果遇到 `no such host` 或 DNS 解析失败的问题，可以使用以下方法解决。

## 快速解决方案

### 方案 1: 临时禁用镜像加速器（使用 Docker Hub）

如果镜像源 DNS 无法解析，可以临时禁用镜像加速器，直接使用 Docker Hub：

1. **打开 Docker Desktop**
2. **Settings > Docker Engine**
3. **临时注释掉或删除 `registry-mirrors`**：

```json
{
  "builder": {
    "gc": {
      "defaultKeepStorage": "20GB",
      "enabled": true
    }
  },
  "experimental": false
}
```

4. **Apply & Restart**

### 方案 2: 更换镜像源（使用可用的镜像源）

如果中科大镜像源不可用，可以尝试其他镜像源：

1. **使用网易或百度镜像源**

```json
{
  "registry-mirrors": [
    "https://hub-mirror.c.163.com",
    "https://mirror.baidubce.com"
  ]
}
```

2. **或只使用一个镜像源**

```json
{
  "registry-mirrors": [
    "https://mirror.baidubce.com"
  ]
}
```

### 方案 3: 配置 DNS 服务器

如果是 DNS 解析问题，可以配置 Docker 使用特定的 DNS 服务器：

1. **Docker Desktop > Settings > Docker Engine**
2. **添加 DNS 配置**：

```json
{
  "dns": [
    "8.8.8.8",
    "114.114.114.114",
    "223.5.5.5"
  ],
  "registry-mirrors": [
    "https://hub-mirror.c.163.com",
    "https://mirror.baidubce.com"
  ]
}
```

DNS 服务器选择：
- `8.8.8.8` - Google DNS
- `114.114.114.114` - 114 DNS（国内）
- `223.5.5.5` - 阿里云 DNS
- `1.1.1.1` - Cloudflare DNS

3. **Apply & Restart**

### 方案 4: 使用代理（如果有）

如果公司或本地有代理服务器：

1. **Docker Desktop > Settings > Resources > Proxies**
2. **配置 HTTP/HTTPS 代理**
3. **保存并重启**

## 验证配置

```bash
# 检查 DNS 配置
docker info | grep -i dns

# 检查镜像源配置
docker info | grep -A 10 "Registry Mirrors"

# 测试 DNS 解析
nslookup docker.mirrors.ustc.edu.cn
ping docker.mirrors.ustc.edu.cn

# 测试其他镜像源
nslookup hub-mirror.c.163.com
nslookup mirror.baidubce.com
```

## 推荐的镜像源配置（中国大陆）

如果中科大镜像源不可用，推荐配置：

```json
{
  "dns": [
    "114.114.114.114",
    "223.5.5.5"
  ],
  "registry-mirrors": [
    "https://hub-mirror.c.163.com",
    "https://mirror.baidubce.com"
  ]
}
```

或者如果网络允许，直接使用 Docker Hub（删除 registry-mirrors 配置）。

## 如果仍然失败

### 方案 A: 使用 VPN 或代理

如果有 VPN 或代理，启用后重试。

### 方案 B: 等待网络恢复

DNS 解析问题可能是暂时的，等待几分钟后重试。

### 方案 C: 手动拉取镜像

如果有其他方式（如其他网络环境），可以先手动拉取镜像：

```bash
# 在其他网络环境拉取镜像
docker pull node:18-slim

# 导出镜像
docker save -o node-18-slim.tar node:18-slim

# 在目标环境导入
docker load -i node-18-slim.tar
```

---

**立即尝试的步骤：**

1. 临时禁用镜像加速器，使用 Docker Hub
2. 或更换为其他镜像源（网易、百度）
3. 配置 DNS 服务器
4. 重启 Docker Desktop
5. 重新运行构建命令
