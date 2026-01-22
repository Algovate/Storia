############################
# 1️⃣ Build 阶段
############################
FROM node:20-slim AS builder

RUN apt-get update && \
    apt-get install -y \
    ffmpeg \
    python3 \
    make \
    g++ \
    ca-certificates \
    pkg-config \
    libcairo2-dev \
    libpango1.0-dev \
    libjpeg-dev \
    libgif-dev \
    librsvg2-dev \
    openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./

# Install node-gyp globally for building native modules
RUN npm install -g node-gyp

# Only force canvas to build from source (not sharp or other modules)
# sharp should use prebuilt binaries which are optimized
ENV npm_config_canvas_binary_host_mirror=""

RUN npm ci && \
    npm rebuild canvas --build-from-source

COPY prisma ./prisma
RUN npx prisma generate

COPY config ./config
COPY . .

# Rebuild canvas after copying all files to ensure it's compiled for the correct architecture
RUN npm rebuild canvas --build-from-source

# ⚠️ build 阶段不连真实数据库
ENV DATABASE_URL="file:/tmp/build.db"

RUN mkdir -p /tmp && touch /tmp/build.db

# Use db push for build-time database creation (faster and more robust for ephemeral DBs)
RUN npx prisma db push

RUN npm run build
RUN npm run build:server


############################
# 2️⃣ Runtime 阶段
############################
FROM node:20-slim

RUN apt-get update && \
    apt-get install -y \
    ffmpeg \
    ca-certificates \
    libcairo2 \
    libpango1.0-0 \
    libjpeg62-turbo \
    libgif7 \
    librsvg2-2 \
    openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NODE_ENV=production

# 只拷贝运行所需文件
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/config ./config
COPY --from=builder /app/dist/server ./dist/server
COPY --from=builder /app/scripts/start-server.js ./scripts/start-server.js

# 运行时目录（⚠️ 会被 volume 覆盖）
RUN mkdir -p \
    public/images \
    public/video \
    public/audio \
    public/exports \
    logs \
    data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD node -e "require('http').get('http://localhost:3000/api/health', r => process.exit(r.statusCode === 200 ? 0 : 1))"

# 🔥 启动时自动迁移数据库（不丢数据）
# ⚠️ 重要：使用编译后的服务器代码以启用 WebSocket 支持
# Detect database type and use appropriate migration command
CMD sh -c "echo 'Running database migrations...' && npx prisma migrate deploy && echo 'Database ready' && npm run start:ws:compiled"
