############################
# 1️⃣ Build 阶段
############################
FROM node:18-slim AS builder

RUN apt-get update && \
    apt-get install -y \
    ffmpeg \
    python3 \
    make \
    g++ \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
RUN npx prisma generate

COPY config ./config
COPY . .

# ⚠️ build 阶段不连真实数据库
ENV DATABASE_URL="file:/tmp/build.db"

RUN mkdir -p /tmp && \
    touch /tmp/build.db && \
    npx prisma db push --accept-data-loss && \
    npm run build && \
    npm run build:server


############################
# 2️⃣ Runtime 阶段
############################
FROM node:18-slim

RUN apt-get update && \
    apt-get install -y \
    ffmpeg \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# 只拷贝运行所需文件
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/config ./config
# Next.js custom server needs access to source files at runtime
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/src/app ./src/app
COPY --from=builder /app/src/middleware.ts ./src/middleware.ts
# Copy config module needed by next.config.ts at runtime
COPY --from=builder /app/src/lib/config ./src/lib/config
# 方案 B：只复制编译后的服务器代码和启动脚本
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
# For PostgreSQL: use migrate deploy (production)
# For SQLite: use db push if migrate deploy fails (for test environments)
CMD sh -c "echo 'Running database migrations...' && (npx prisma migrate deploy || (echo 'Migration deploy failed, trying db push for SQLite...' && npx prisma db push)) && echo 'Database ready' && npm run start:ws:compiled"
