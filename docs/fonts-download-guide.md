# 字体文件下载指南

由于网络环境限制，如果自动下载脚本无法工作，可以使用以下替代方案获取字体文件。

## 方案 1: 使用多 CDN 源脚本（推荐）

运行改进的下载脚本，它会尝试多个 CDN 源：

```bash
npm run download-fonts:cdn
```

这个脚本会依次尝试：
1. **jsDelivr CDN** - 通常最稳定
2. **unpkg CDN** - 备用源
3. **Google Fonts** - 最后备用

## 方案 2: 使用 npm 包（无需下载）

如果网络可以访问 npm registry，可以直接安装字体包：

```bash
npm install @fontsource/inter @fontsource/noto-serif-sc
```

然后修改 `src/app/layout.tsx` 使用 `node_modules` 中的字体文件路径。

## 方案 3: 手动下载

### 从 GitHub 下载

1. **Inter 字体**:
   - 访问: https://github.com/fontsource/fontsource/tree/main/packages/inter
   - 下载 `files/` 目录下的字体文件
   - 需要文件: `inter-latin-400-normal.woff2`, `inter-latin-500-normal.woff2`, `inter-latin-600-normal.woff2`, `inter-latin-700-normal.woff2`
   - 重命名为: `Inter-Regular.woff2`, `Inter-Medium.woff2`, `Inter-SemiBold.woff2`, `Inter-Bold.woff2`
   - 放置到: `public/fonts/inter/`

2. **Noto Serif SC 字体**:
   - 访问: https://github.com/fontsource/fontsource/tree/main/packages/noto-serif-sc
   - 下载 `files/` 目录下的字体文件
   - 需要文件: `noto-serif-sc-latin-400-normal.woff2`, `noto-serif-sc-latin-500-normal.woff2`, `noto-serif-sc-latin-700-normal.woff2`
   - 重命名为: `Noto-Serif-SC-Regular.woff2`, `Noto-Serif-SC-Medium.woff2`, `Noto-Serif-SC-Bold.woff2`
   - 放置到: `public/fonts/noto-serif-sc/`

### 从 jsDelivr 直接下载

可以直接从浏览器下载以下文件：

**Inter 字体:**
- https://cdn.jsdelivr.net/npm/@fontsource/inter@5.1.0/files/inter-latin-400-normal.woff2 → `Inter-Regular.woff2`
- https://cdn.jsdelivr.net/npm/@fontsource/inter@5.1.0/files/inter-latin-500-normal.woff2 → `Inter-Medium.woff2`
- https://cdn.jsdelivr.net/npm/@fontsource/inter@5.1.0/files/inter-latin-600-normal.woff2 → `Inter-SemiBold.woff2`
- https://cdn.jsdelivr.net/npm/@fontsource/inter@5.1.0/files/inter-latin-700-normal.woff2 → `Inter-Bold.woff2`

**Noto Serif SC 字体:**
- https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@5.1.0/files/noto-serif-sc-latin-400-normal.woff2 → `Noto-Serif-SC-Regular.woff2`
- https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@5.1.0/files/noto-serif-sc-latin-500-normal.woff2 → `Noto-Serif-SC-Medium.woff2`
- https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@5.1.0/files/noto-serif-sc-latin-700-normal.woff2 → `Noto-Serif-SC-Bold.woff2`

### 目录结构

下载完成后，确保目录结构如下：

```
public/
  fonts/
    inter/
      Inter-Regular.woff2
      Inter-Medium.woff2
      Inter-SemiBold.woff2
      Inter-Bold.woff2
    noto-serif-sc/
      Noto-Serif-SC-Regular.woff2
      Noto-Serif-SC-Medium.woff2
      Noto-Serif-SC-Bold.woff2
```

## 方案 4: 使用代理或 VPN

如果网络环境限制了对 Google Fonts 的访问，可以：
1. 配置代理环境变量
2. 使用 VPN
3. 在可以访问的机器上下载后传输文件

## 验证

下载完成后，运行构建命令验证字体是否正确加载：

```bash
npm run build
```

如果构建成功且没有字体相关的错误，说明字体文件已正确配置。
