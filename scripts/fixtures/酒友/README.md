# 酒友系列使用说明 (Wine Friend Series Guide)

## 概述 (Overview)

本文档说明如何使用 `setup-jiuyou-series.ts` 脚本为《酒友》故事创建完整的系列设置。

## 已创建内容 (What Was Created)

✅ **系列 (Series)**: 酒友 (Wine Friend)
- ID: `cml7oxb4v00001ikz8vyrvtv7`
- 类型: 真人实景 (live_action)
- 风格: 中国古装剧，喜剧元素
- 色调: 温暖色调 (酒红、金黄、自然棕色)

✅ **角色 (Characters)**: 2个
1. **车生** - 主角，嗜酒的善良中年人
2. **狐狸书生** - 具有双重形态（狐形 + 书生形态）的狐仙

✅ **场景 (Locations)**: 3个
1. **车生的卧室** - 温馨的私密空间
2. **集市** - 热闹的商业场所
3. **农田** - 广阔的荞麦田

✅ **道具 (Items)**: 2个
1. **酒瓮** - 故事核心道具
2. **银子** - 财富象征

✅ **分集规划 (Episodes)**: 3集
1. **醉狐相遇** - 车生与狐狸的奇妙相遇
2. **致富之路** - 狐狸帮助车生发财
3. **挚友送别** - 深厚友谊与最终离别

## 使用方法 (Usage)

### 首次运行 (First Time Setup)

```bash
cd /Users/rodin/Workspace/algovate/Storia
npx tsx scripts/setup-jiuyou-series.ts
```

### 查看数据库 (View Database)

运行脚本后，可以通过以下方式查看创建的数据：

```bash
npm run db:studio
```

在 Prisma Studio 中检查以下表：
- `Series` - 查看系列信息
- `SeriesCharacter` - 查看角色
- `SeriesLocation` - 查看场景
- `SeriesItem` - 查看道具
- `SeriesOutline` - 查看系列大纲
- `EpisodeBrief` - 查看分集规划

### 在Web应用中使用 (Use in Web App)

1. 启动开发服务器：
   ```bash
   npm run dev
   ```

2. 访问应用，在系列列表中找到"酒友"

3. 基于分集规划创建具体剧集：
   - 使用 Episode Brief 作为参考
   - 为每集添加具体的故事文本
   - 利用预定义的角色、场景和道具

## 下一步 (Next Steps)

### 创建第一集

1. 在Web应用中选择"酒友"系列
2. 创建新剧集，选择 Episode 1: "醉狐相遇"
3. 添加详细的故事文本
4. 系统会自动关联系列中的角色和场景

### 角色形态切换

狐狸书生具有两种形态（定义在 `formsJson` 中）：
- **狐形**: 赤红色的狐狸
- **书生形态**: 英俊的紫袍书生

在分镜中可以指定使用哪种形态。

### 自定义配置

如需修改系列配置，可以：
1. 在 Prisma Studio 中直接编辑
2. 修改 `setup-jiuyou-series.ts` 并重新运行（注意：会创建新系列）

## 技术细节 (Technical Details)

### 文件位置
- **脚本**: `/Users/rodin/Workspace/algovate/Storia/scripts/setup-jiuyou-series.ts`
- **原始故事**: `/Users/rodin/Workspace/algovate/Storia/scripts/fixtures/酒友/酒友.txt`
- **分析文档**: `/Users/rodin/Workspace/algovate/Storia/scripts/fixtures/酒友/酒友_analysis.md`

### 数据库模型
使用的主要 Prisma 模型：
- `Series` - 系列主表
- `SeriesCharacter` - 系列级角色模板
- `SeriesLocation` - 系列级场景模板
- `SeriesItem` - 系列级道具模板
- `SeriesOutline` - 系列大纲
- `EpisodeBrief` - 分集规划

### 色彩方案
```json
{
  "酒红": "#8B2635",
  "金黄": "#D4AF37",
  "自然棕": "#8B7355",
  "雅灰蓝": "#5B6E7D",
  "紫罗兰": "#6A4C93"
}
```

## 故障排除 (Troubleshooting)

### 重复运行脚本
脚本每次运行都会创建新的系列实例。如果需要重置：

1. 删除旧系列：
   ```bash
   npm run db:studio
   # 在 Series 表中删除对应记录
   ```

2. 或者修改脚本，在创建前先检查是否存在

### 依赖问题
确保已安装所有依赖：
```bash
npm install
```

## 参考资料 (References)

- 原著: 《聊斋志异·酒友》
- 故事分析: [酒友_analysis.md](file:///Users/rodin/Workspace/algovate/Storia/scripts/fixtures/酒友/酒友_analysis.md)
- 实施计划: [implementation_plan.md](file:///Users/rodin/.gemini/antigravity/brain/e8457ed8-b0e2-4aab-b7a6-ac5a40783cbd/implementation_plan.md)
