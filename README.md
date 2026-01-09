# 好剧工坊

> 让好故事动起来

好剧工坊是一个**面向创作者的智能系列内容生产系统**。

好剧工坊不是一个简单的创作工具，而是一个**理解故事、协助创作、支持系列化生产**的智能系统。它帮助创作者把复杂的创作过程结构化、可视化，让故事从构思到呈现，**每一步都有智能协助**。

## ✨ 核心特性

### 🎯 把复杂创作，交给系统处理

在好剧工坊中：
- **智能拆解**：长剧本可以被智能拆解为可制作的剧集
- **统一管理**：角色、场景和道具被系统统一管理与复用
- **系统协助**：每一集内容，都在系统协助下快速完成

你不需要事事亲力亲为，系统会在关键节点**给出判断、建议和执行支持**。

### 🎬 智能故事解析
- **自动分镜**：将自然语言故事自动拆解为场景和分镜
- **智能模式检测**：自动识别故事类型（日常叙事 / 动作战斗），选择最适合的生成模式
- **角色提取**：自动识别故事中的角色及其特征

### 🎨 角色一致性保证
- **参考图生成**：自动生成角色参考图，确保视觉一致性
- **一致性校验**：自动检测生成图像的角色一致性，支持重试机制
- **可配置一致性阈值**：针对不同漫画模式提供不同的严格度设置

### 🚀 动作漫画模式（Action Comic Mode）
- **动作语义分析**：智能分析动作类型、阶段和强度
- **视觉特效引擎**：自动添加速度线、冲击效果、爆炸等漫画特效
- **文字叠加**：自动添加对话气泡和拟声词（SFX）
- **双版本输出**：同时生成带特效的漫画版本和无字幕的干净版本（用于视频导出）

### 📤 多格式导出
- **Webtoon 格式**：适合移动端阅读的垂直滚动格式
- **PNG 下载**：高质量图片打包下载
- **PDF 打印**：适合打印的排版格式
- **字幕层导出**：单独导出对话和特效文字（PNG/JSON/SVG）

### 🚀 从静态到动态，智能升级

好剧工坊理解内容所处的不同阶段：
- 什么时候适合用静态表达
- 什么时候可以升级为动态呈现

你可以在系统引导下逐步演进内容形式，而不是推倒重来。

### ⚙️ 灵活的模型配置
- **独立模型配置**：为不同 AI 任务（故事解析、动作分析、图像生成等）独立配置模型
- **智能默认值**：未配置时使用合理的默认模型
- **完全可定制**：支持为每个任务选择最适合的模型

## 🛠️ 技术栈

- **框架**: Next.js 15 (App Router)
- **语言**: TypeScript
- **数据库**: Prisma + SQLite
- **样式**: Tailwind CSS
- **AI 模型**: Google Gemini API
- **图像处理**: Canvas, Sharp
- **UI 组件**: 自定义组件库

## 🚀 快速开始

### 前置要求

- Node.js 18+ 
- npm 或 yarn
- Google Gemini API Key

### 安装步骤

```bash
# 1. 克隆项目
git clone <repository-url>
cd Storia

# 2. 安装依赖
npm install

# 3. 配置环境变量
cp .env.example .env
# 编辑 .env 文件，填入你的 LLM_API_KEY

# 4. 初始化数据库
npx prisma db push

# 5. 启动开发服务器
npm run dev
```

访问 http://localhost:3000 开始使用。

## 📁 项目结构

```
src/
├── app/                      # Next.js App Router
│   ├── api/                  # API 路由
│   │   └── episodes/
│   │       └── [id]/
│   │           ├── story/parse/      # 故事解析
│   │           ├── panels/generate/  # 分镜生成
│   │           ├── export/           # 导出功能
│   │           └── ...
│   └── episodes/             # 剧集页面
│       ├── new/              # 创建剧集
│       └── [id]/
│           ├── story/        # 故事输入
│           ├── characters/   # 角色管理
│           ├── panels/       # 分镜管理
│           └── export/       # 导出页面
├── components/               # React 组件
│   ├── ui/                  # 基础 UI 组件
│   ├── layout/              # 布局组件
│   └── episode/             # 剧集相关组件
├── lib/                      # 工具函数和核心逻辑
│   ├── gemini.ts            # Gemini API 封装
│   ├── actionPlanner.ts     # 动作语义分析
│   ├── comicFxEngine.ts     # 漫画特效引擎
│   ├── textOverlay.ts       # 文字叠加
│   ├── comicModeDetector.ts # 漫画模式检测
│   ├── consistencyProfiles.ts # 一致性配置
│   └── ...
└── types/                    # TypeScript 类型定义
```

## 🎯 功能模块

### 剧集管理
- ✅ 创建、删除剧集
- ✅ 剧集状态跟踪
- ✅ 剧集概览和导航

### 故事解析
- ✅ 自然语言故事输入
- ✅ 自动场景和分镜拆分
- ✅ 角色信息提取
- ✅ 智能漫画模式检测

### 角色系统
- ✅ 角色信息管理
- ✅ 参考图生成和确认
- ✅ 角色一致性检查

### 分镜管理
- ✅ 可视化分镜列表
- ✅ 分镜编辑（动作、情绪、镜头、台词）
- ✅ 批量生成和单个生成
- ✅ 版本切换（有字幕/无字幕）

### 漫画生成
- ✅ 基于前一分镜的连贯生成
- ✅ 动作模式特效自动添加
- ✅ 对话气泡和拟声词叠加
- ✅ 一致性自动校验

### 导出功能
- ✅ Webtoon 格式
- ✅ PNG 打包下载
- ✅ PDF 打印格式
- ✅ 字幕层单独导出

## ⚙️ 环境变量配置

创建 `.env` 文件（参考 `.env.example`）：

### 必需配置

```env
# Gemini API 密钥（必需）
# 获取方式：https://ai.google.dev/
LLM_API_KEY="your-gemini-api-key"

# 数据库连接字符串（必需）
DATABASE_URL="file:./dev.db"
```

### AI 模型配置（可选）

每个功能可以独立配置不同的模型，未设置时使用默认值：

```env
# 故事解析模型 - 用于将自然语言故事解析为场景和分镜
# 推荐：models/gemini-3-pro-preview（更准确）或 models/gemini-3-flash-preview（更快）
STORY_PARSE_MODEL="models/gemini-3-flash-preview"

# 故事生成模型 - 用于根据用户想法生成完整故事
# 推荐：models/gemini-3-pro-preview（更高质量、更有创意）
STORY_GENERATION_MODEL="models/gemini-3-flash-preview"

# 故事优化模型 - 用于优化和改进现有故事文本
# 推荐：models/gemini-3-pro-preview（更好的语言润色能力）
STORY_IMPROVEMENT_MODEL="models/gemini-3-flash-preview"

# 动作分析模型 - 用于分析动作语义（类别、阶段、强度、镜头、特效等）
# 推荐：models/gemini-3-flash-preview（快速响应）
ACTION_ANALYSIS_MODEL="models/gemini-3-flash-preview"

# 图像生成模型 - 用于生成角色参考图、场景图和分镜图像
# 推荐：models/gemini-3-pro-image-preview（专门优化）或 models/gemini-3-flash-preview
IMAGE_GEN_MODEL="models/gemini-3-flash-preview"

# 相似度检查模型 - 用于检查生成图像与参考图像的角色一致性
# 推荐：models/gemini-3-flash-preview（快速检查）
SIMILARITY_MODEL="models/gemini-3-flash-preview"

# 漫画模式检测模型 - 用于自动检测故事类型（日常叙事 / 动作战斗）
# 推荐：models/gemini-3-flash-preview（快速检测）
COMIC_MODE_DETECTION_MODEL="models/gemini-3-flash-preview"

# 视频分析模型 - 用于分析分镜并优化视频参数（时长、镜头运动、转场、音效、BGM氛围等）
# 推荐：models/gemini-3-pro-preview（更好的分析和推理能力）
VIDEO_ANALYSIS_MODEL="models/gemini-3-flash-preview"

# 文本转语音模型 - 用于生成分镜配音
# 注意：TTS 模型不使用 "models/" 前缀
# 推荐：gemini-2.5-flash-preview-tts（快速）或 gemini-2.5-pro-preview-tts（更高质量）
TTS_MODEL="gemini-2.5-flash-preview-tts"
```

### AI 参数配置（可选）

```env
# 通用最大重试次数 - 用于 withRetry 辅助函数的默认重试次数
# 默认值：3
AI_MAX_RETRIES=3

# 重试基础延迟（毫秒）- 用于指数退避重试策略的基础延迟时间
# 默认值：1000（1秒）
AI_RETRY_BASE_DELAY_MS=1000

# 分镜生成最大重试次数 - 用于分镜生成时的一致性检查重试次数
# 默认值：3
AI_PANEL_GENERATION_MAX_RETRIES=3

# 模型温度参数（可选）- 控制模型输出的随机性，范围：0.0-2.0
# 较低值（0.0-0.5）：更确定、更一致
# 较高值（1.0-2.0）：更随机、更有创造性
# 默认：不设置，使用模型默认值
# AI_TEMPERATURE=0.7

# 最大 token 数（可选）- 限制模型响应的最大 token 数
# 默认：不设置，使用模型默认值
# AI_MAX_TOKENS=4096
```

**配置说明**：
- 所有配置项都是可选的，未设置时使用合理的默认值
- 每个任务可以独立配置不同的模型，互不依赖
- 支持为不同任务选择最适合的模型（例如：故事解析用文本模型，图像生成用图像模型）
- 模型命名规范：
  - 文本/图像模型：使用 `models/` 前缀（如 `models/gemini-3-pro-preview`）
  - TTS 模型：不使用 `models/` 前缀（如 `gemini-2.5-flash-preview-tts`）

## 📝 开发指南

### 可用脚本

```bash
# 开发模式
npm run dev

# 构建生产版本
npm run build

# 启动生产服务器
npm run start

# 代码检查
npm run lint

# 数据库操作
npm run db:generate  # 生成 Prisma Client
npm run db:push      # 推送 schema 到数据库
npm run db:studio    # 打开 Prisma Studio
```

### 数据库迁移

```bash
# 修改 schema 后推送更改
npx prisma db push

# 查看数据库
npx prisma studio
```

## 🏗️ 核心架构

### 工作流程

```
1. 创建项目
   ↓
2. 输入故事文本
   ↓
3. 智能解析故事
   ├─ 自动检测漫画模式（normal/action）
   ├─ 提取角色信息
   └─ 生成场景和分镜
   ↓
4. 确认角色参考图
   ↓
5. 编辑分镜（可选）
   ↓
6. 生成漫画图像
   ├─ 动作模式：分析动作语义
   ├─ 应用视觉特效
   ├─ 添加对话和拟声词
   └─ 一致性校验
   ↓
7. 导出漫画
```

### 关键设计

- **编辑式生成**：每个分镜基于前一分镜生成，保证连贯性
- **模块化特效**：视觉特效和文字叠加作为后处理步骤，可独立导出
- **智能模式切换**：根据故事内容自动选择最适合的生成模式
- **一致性保证**：多层次的相似度检查和重试机制

## 📚 相关文档

- [PRD v0.1](./docs/PRD-0.1.md) - 初始产品需求文档
- [PRD v0.2](./docs/PRD-0.2.md) - Action Comic Mode 需求文档
- [PRD v0.3](./docs/PRD-0.3.md) - Anime Video Export Mode 需求文档

## 📄 License

Private
