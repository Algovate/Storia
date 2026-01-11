# 使用官方 Node.js 运行时作为基础镜像
FROM node:18-slim

# 安装系统依赖 (FFmpeg 和其他构建工具)
RUN apt-get update && \
    apt-get install -y \
    ffmpeg \
    python3 \
    make \
    g++ \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# 设置工作目录
WORKDIR /app

# 复制 package 文件
COPY package*.json ./

# 安装所有依赖（包括 devDependencies，构建 Next.js 需要）
RUN npm ci && npm cache clean --force

# 复制 Prisma schema
COPY prisma ./prisma/

# 生成 Prisma Client
RUN npx prisma generate

# 复制配置文件
COPY config ./config/

# 复制源代码
COPY . .

# 构建 Next.js 应用（需要 devDependencies）
# 创建临时数据库文件并初始化 schema（用于构建时的数据库验证）
RUN mkdir -p /tmp && \
    touch /tmp/build.db && \
    DATABASE_URL="file:/tmp/build.db" npx prisma db push --accept-data-loss && \
    DATABASE_URL="file:/tmp/build.db" npm run build

# 创建必要的目录
RUN mkdir -p public/images public/video public/audio public/exports logs data

# 设置权限
RUN chmod -R 755 public logs data

# 暴露端口
EXPOSE 3000

# 健康检查
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD node -e "require('http').get('http://localhost:3000/api/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# 启动应用
CMD ["npm", "start"]
