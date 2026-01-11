# Docker 镜像加速器配置指南

在中国大陆等地区，访问 Docker Hub 可能较慢。配置镜像加速器可以显著提升镜像拉取速度。

## macOS / Windows (Docker Desktop)

### 方法 1: 通过 GUI 配置（推荐）

1. **打开 Docker Desktop**
2. **进入设置**
   - 点击右上角的 **Settings**（设置）图标（齿轮图标）
   - 或使用菜单：**Docker Desktop > Preferences** (macOS) / **Settings** (Windows)

3. **配置镜像加速器**
   - 在左侧菜单选择 **Docker Engine**
   - 在右侧编辑器中，找到或添加 `registry-mirrors` 配置
   - 配置格式如下：

```json
{
  "builder": {
    "gc": {
      "defaultKeepStorage": "20GB",
      "enabled": true
    }
  },
  "experimental": false,
  "registry-mirrors": [
    "https://docker.mirrors.ustc.edu.cn",
    "https://hub-mirror.c.163.com",
    "https://mirror.baidubce.com"
  ]
}
```

4. **应用并重启**
   - 点击 **Apply & Restart**（应用并重启）
   - 等待 Docker 重启完成

### 方法 2: 通过配置文件

#### macOS

配置文件路径：`~/.docker/daemon.json`

```bash
# 创建配置目录（如果不存在）
mkdir -p ~/.docker

# 创建或编辑配置文件
nano ~/.docker/daemon.json
```

添加以下内容：

```json
{
  "registry-mirrors": [
    "https://docker.mirrors.ustc.edu.cn",
    "https://hub-mirror.c.163.com",
    "https://mirror.baidubce.com"
  ]
}
```

然后重启 Docker Desktop。

#### Windows

配置文件路径：`%USERPROFILE%\.docker\daemon.json`

创建或编辑该文件，添加相同内容，然后重启 Docker Desktop。

## Linux

### Ubuntu / Debian

配置文件路径：`/etc/docker/daemon.json`

```bash
# 创建或编辑配置文件
sudo nano /etc/docker/daemon.json
```

添加以下内容：

```json
{
  "registry-mirrors": [
    "https://docker.mirrors.ustc.edu.cn",
    "https://hub-mirror.c.163.com",
    "https://mirror.baidubce.com"
  ]
}
```

重启 Docker 服务：

```bash
sudo systemctl daemon-reload
sudo systemctl restart docker
```

验证配置：

```bash
docker info | grep -A 10 "Registry Mirrors"
```

## 常用镜像加速器地址

### 国内镜像源

1. **中科大镜像**（推荐）
   ```
   https://docker.mirrors.ustc.edu.cn
   ```

2. **网易云镜像**
   ```
   https://hub-mirror.c.163.com
   ```

3. **百度云镜像**
   ```
   https://mirror.baidubce.com
   ```

4. **阿里云镜像**（需要登录阿里云获取专属地址）
   - 访问：https://cr.console.aliyun.com/cn-hangzhou/instances/mirrors
   - 登录后获取专属加速地址
   - 格式：`https://<你的ID>.mirror.aliyuncs.com`

5. **腾讯云镜像**
   ```
   https://mirror.ccs.tencentyun.com
   ```

6. **Docker 中国官方镜像**（已停止维护，不推荐）
   ```
   https://registry.docker-cn.com
   ```

### 多镜像源配置

可以配置多个镜像源，Docker 会按顺序尝试：

```json
{
  "registry-mirrors": [
    "https://docker.mirrors.ustc.edu.cn",
    "https://hub-mirror.c.163.com",
    "https://mirror.baidubce.com"
  ]
}
```

## 验证配置

配置完成后，验证是否生效：

```bash
# 查看 Docker 信息
docker info

# 或查看镜像源配置
docker info | grep -A 10 "Registry Mirrors"
```

应该能看到配置的镜像源列表。

## 测试镜像拉取速度

```bash
# 测试拉取一个小镜像
time docker pull alpine:latest

# 或者测试项目需要的镜像
time docker pull node:18-slim
time docker pull postgres:14-alpine
time docker pull redis:7-alpine
time docker pull nginx:alpine
```

## 阿里云专属加速器配置（推荐国内用户）

阿里云提供专属加速地址，速度通常最快：

1. **注册/登录阿里云账号**
   - 访问：https://www.aliyun.com

2. **获取专属加速地址**
   - 访问：https://cr.console.aliyun.com/cn-hangzhou/instances/mirrors
   - 或搜索：阿里云容器镜像服务
   - 选择你的地域（如：华东1-杭州）
   - 复制专属加速地址

3. **配置到 Docker**
   按照上面的步骤，将阿里云专属地址添加到 `registry-mirrors`

## 常见问题

### 1. 配置文件格式错误

确保 JSON 格式正确：
- 使用双引号
- 逗号正确
- 最后一个元素后不要有逗号

可以使用在线 JSON 验证工具检查格式。

### 2. Docker Desktop 无法启动

如果配置错误导致 Docker 无法启动：
- macOS: 删除 `~/.docker/daemon.json` 并重启 Docker Desktop
- 或通过 GUI 界面重置配置

### 3. 仍然很慢

- 尝试不同的镜像源
- 检查网络连接
- 使用阿里云等需要登录的专属加速器（通常更快）

### 4. 部分镜像仍从 Docker Hub 拉取

镜像加速器主要加速 Docker Hub 的镜像。如果使用的是其他 Registry（如 `gcr.io`、`quay.io`），需要单独配置或使用代理。

## 推荐配置（中国大陆）

对于中国大陆用户，推荐配置：

```json
{
  "registry-mirrors": [
    "https://docker.mirrors.ustc.edu.cn",
    "https://hub-mirror.c.163.com",
    "https://mirror.baidubce.com"
  ]
}
```

如果使用阿里云，优先使用阿里云专属地址：

```json
{
  "registry-mirrors": [
    "https://<你的ID>.mirror.aliyuncs.com",
    "https://docker.mirrors.ustc.edu.cn",
    "https://hub-mirror.c.163.com"
  ]
}
```

---

**配置完成后，重新运行：**

```bash
docker-compose up -d --build
```

镜像拉取速度应该会显著提升。
