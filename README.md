# Storia

一致性漫画生成平台 - Consistent Comic Generation Platform

## 技术栈

- **框架**: Next.js 15 (App Router)
- **语言**: TypeScript
- **数据库**: Prisma + SQLite
- **样式**: Tailwind CSS
- **AI**: Google Gemini API

## 快速开始

```bash
# 安装依赖
npm install

# 初始化数据库
npx prisma db push

# 启动开发服务器
npm run dev
```

访问 http://localhost:3000

## 项目结构

```
src/
├── app/                 # Next.js App Router
│   ├── api/            # API 路由
│   └── projects/       # 项目页面
├── components/         # React 组件
│   ├── ui/            # 基础 UI 组件
│   └── project/       # 项目相关组件
└── lib/               # 工具函数
    ├── db.ts          # Prisma 客户端
    ├── gemini.ts      # Gemini API
    └── constants.ts   # 常量定义
```

## 功能模块

| 模块 | 状态 |
|------|------|
| 项目管理 | ✅ |
| 故事解析 | ✅ |
| 角色系统 | ✅ |
| 分镜编辑 | ✅ |
| 漫画生成 | ⚡ 模拟 |
| 导出功能 | ⚡ UI |

## 环境变量

复制 `.env.example` 为 `.env.local`:

```env
DATABASE_URL="file:./dev.db"
LLM_API_KEY="your-gemini-api-key"
```

## License

Private
