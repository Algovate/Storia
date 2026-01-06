# 多剧集长故事设计方案

本文档针对连续剧/系列剧的故事设计架构进行深入分析，提出在整体故事与单集故事之间保持一致性、连贯性并避免重复的完整方案。

---

## 一、现状分析

### 当前数据模型

```mermaid
graph TD
    Series["Series (系列)"] --> Episode["Episode (剧集/剧集)"]
    Series --> SeriesCharacter["SeriesCharacter (角色模板)"]
    Series --> SeriesLocation["SeriesLocation (场景模板)"]
    Series --> SeriesStoryTemplate["SeriesStoryTemplate (故事模板)"]
    
    Episode --> Character["Character (剧集角色)"]
    Episode --> Story["Story (故事)"]
    Story --> Scene["Scene (场景)"]
    Scene --> Panel["Panel (分镜)"]
    
    Character -.->|seriesCharacterId| SeriesCharacter
    Scene -.->|seriesLocationId| SeriesLocation
```

### 已有功能

| 层级 | 已实现 | 待扩展 |
|------|--------|--------|
| **系列层** | 视觉/音频基线、角色/场景模板、故事模板 | 主线剧情追踪、角色弧线、连贯性规则 |
| **剧集层** | 继承系列设置、角色/场景同步 | 剧集间关联、进度追踪 |
| **场景层** | 场景与系列场景绑定 | 场景复用检测 |

---

## 二、核心设计理念

### 2.1 两层 + 虚拟分组架构

> [!NOTE]
> 经过权衡，采用**两层 + 虚拟分组**方案，而非传统的三层（系列-季-剧集）结构。
> 这样既保持架构简洁，又能满足长篇系列的分季需求。

**设计决策对比：**

| 方案 | 数据复杂度 | 用户心智负担 | 灵活性 |
|------|-----------|-------------|--------|
| 三层 (Series → Season → Episode) | 高 | 高 | 固定结构 |
| **两层 + 虚拟分组** (推荐) | 低 | 低 | 按需分组 |

**最终架构：**

```
┌─────────────────────────────────────────────────────────────────┐
│                    Series (系列层 - 宏观架构)                      │
│  ┌──────────────┬────────────────┬─────────────────────────┐   │
│  │ SeriesBible  │ MasterArcs     │ PlotThreads             │   │
│  │ 世界观/规则   │ 主角色弧线      │ 主线/支线追踪             │   │
│  │              │                │                         │   │
│  │ seasonConfigs│ (可选季配置)    │                         │   │
│  └──────────────┴────────────────┴─────────────────────────┘   │
├─────────────────────────────────────────────────────────────────┤
│                    Episode (剧集层 - 微观叙事)                     │
│  ┌──────────────┬────────────────┬─────────────────────────┐   │
│  │ seasonNumber │ arcName        │ EpisodeGoal             │   │
│  │ (可选季号)    │ (可选弧名)      │ 单集目标                 │   │
│  ├──────────────┼────────────────┼─────────────────────────┤   │
│  │ A/B/C Stories│ Hooks          │ Cliffhangers            │   │
│  │ 多线叙事      │ 开头钩子        │ 结尾悬念                 │   │
│  └──────────────┴────────────────┴─────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

**UI 层智能分组：**
- 默认显示所有剧集（平铺视图）
- 当剧集设置了 `seasonNumber` 时，自动按季分组显示
- 用户无需强制使用分季功能

### 2.2 一致性保障机制

| 机制 | 描述 | 实现方式 |
|------|------|----------|
| **角色状态机** | 追踪角色知识/关系/情感随剧集变化 | `CharacterState` 按剧集快照 |
| **时间线管理** | 确保事件顺序正确 | `Timeline` 模型 + 验证 |
| **伏笔回收表** | 追踪已埋设的伏笔及其回收状态 | `PlotThread` 状态追踪 |
| **元素使用统计** | 避免情节设备重复 | `UsedElements` 去重检查 |

### 2.3 避免重复策略

```mermaid
graph LR
    subgraph 重复检测
        A[新场景/情节] --> B{相似度检查}
        B -->|相似| C[提示变奏建议]
        B -->|不相似| D[允许使用]
    end
    
    subgraph 变奏策略
        C --> E[视角轮换]
        C --> F[赌注升级]
        C --> G[时空变换]
    end
```

---

## 三、扩展数据模型

### 3.1 新增模型

```prisma
// 系列圣经 - 世界观与核心规则
model SeriesBible {
  id           String   @id @default(cuid())
  seriesId     String   @unique
  series       Series   @relation(fields: [seriesId], references: [id], onDelete: Cascade)
  
  // 世界观
  worldSetting    String?  // 世界观描述
  timePeriod      String?  // 时代背景
  geography       String?  // 地理设定
  socialRules     String?  // 社会规则
  magicSystem     String?  // 魔法/科技体系（如适用）
  
  // 核心主题
  centralTheme    String?  // 核心主题（如：成长、救赎、复仇）
  thematicMotifs  String?  // JSON: 主题母题列表
  
  // 叙事规则
  narrativeRules  String?  // JSON: { pov, tense, allowedDevices[], forbiddenDevices[] }
  toneSpectrum    String?  // JSON: { min: "dark", max: "hopeful", default: "bittersweet" }
  
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}

// 剧情线 - 追踪主线/支线状态
model PlotThread {
  id           String   @id @default(cuid())
  seriesId     String
  series       Series   @relation(fields: [seriesId], references: [id], onDelete: Cascade)
  
  name         String   // 线索名称
  description  String?  // 详细描述
  threadType   String   // "main" | "sub" | "character" | "mystery"
  status       String   // "setup" | "developing" | "climax" | "resolved" | "abandoned"
  priority     Int      @default(0) // 重要性排序
  
  // 状态追踪
  setupEpisode     String?  // 首次埋设的剧集ID
  lastTouchedEpisode String? // 最后触及的剧集ID
  resolutionEpisode  String? // 解决的剧集ID
  
  // 关联
  linkedCharacterIds String?  // JSON: 相关角色ID列表
  linkedLocationIds  String?  // JSON: 相关场景ID列表
  
  // 备注
  notes        String?  // 编剧备注
  
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  episodes     PlotThreadEpisode[]

  @@index([seriesId])
  @@index([status])
}

// 剧情线与剧集的关联（多对多）
model PlotThreadEpisode {
  id           String   @id @default(cuid())
  plotThreadId String
  plotThread   PlotThread @relation(fields: [plotThreadId], references: [id], onDelete: Cascade)
  episodeId    String
  
  touchType    String   // "setup" | "advance" | "payoff" | "reference"
  significance String?  // "minor" | "moderate" | "major"
  notes        String?
  
  @@unique([plotThreadId, episodeId])
  @@index([episodeId])
}

// 角色弧线 - 跨剧集角色发展
model CharacterArc {
  id           String   @id @default(cuid())
  seriesCharacterId String
  seriesCharacter   SeriesCharacter @relation(fields: [seriesCharacterId], references: [id], onDelete: Cascade)
  
  arcType      String   // "growth" | "fall" | "flat" | "transformation"
  startState   String?  // 角色起始状态描述
  endState     String?  // 预期终点状态
  keyMoments   String?  // JSON: [{ episodeId, type, description }]
  
  // 当前状态追踪
  currentPhase String?  // "beginning" | "rising" | "crisis" | "climax" | "resolution"
  
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  @@index([seriesCharacterId])
}

// 角色状态快照 - 每集角色状态
model CharacterStateSnapshot {
  id           String   @id @default(cuid())
  characterId  String
  episodeId    String   // 对应剧集
  episodeOrder Int      // 剧集顺序，用于排序
  
  // 知识状态
  knowledgeState String? // JSON: { knows: [], doesntKnow: [], suspects: [] }
  
  // 关系状态
  relationships  String? // JSON: [{ targetId, relation, sentiment, intensity }]
  
  // 情感状态
  emotionalState String? // 当前情感基调
  
  // 物理状态
  physicalState  String? // 伤病/变化等
  
  // 位置
  lastKnownLocation String?
  
  createdAt    DateTime @default(now())
  
  @@unique([characterId, episodeId])
  @@index([episodeId])
}

// 已使用元素 - 防重复
model UsedElement {
  id           String   @id @default(cuid())
  seriesId     String
  series       Series   @relation(fields: [seriesId], references: [id], onDelete: Cascade)
  
  elementType  String   // "plot_device" | "revelation" | "location_event" | "dialogue_pattern"
  description  String   // 元素描述
  firstUsedIn  String   // 首次使用的剧集ID
  usageCount   Int      @default(1)
  
  // 变奏记录
  variations   String?  // JSON: [{ episodeId, howVaried }]
  
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  @@index([seriesId, elementType])
}

// 时间线事件
model TimelineEvent {
  id           String   @id @default(cuid())
  seriesId     String
  series       Series   @relation(fields: [seriesId], references: [id], onDelete: Cascade)
  
  episodeId    String?  // 关联剧集（可选，系列级事件可为空）
  sceneId      String?  // 关联场景（可选）
  
  eventTime    String   // 事件时间（故事内时间，如 "Day 1 - Morning"）
  sortOrder    Int      // 用于排序的数值
  
  title        String
  description  String?
  
  // 关联
  characterIds String?  // JSON: 参与角色ID
  locationId   String?  // 发生地点
  
  isFlashback  Boolean  @default(false) // 是否回忆
  isFlashforward Boolean @default(false) // 是否预叙
  
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  @@index([seriesId, sortOrder])
  @@index([episodeId])
}
```

### 3.2 Series 与 Episode 模型扩展

```prisma
model Series {
  // ... 现有字段 ...
  
  // 新增关联
  bible          SeriesBible?
  plotThreads    PlotThread[]
  usedElements   UsedElement[]
  timelineEvents TimelineEvent[]
  outline        SeriesOutline?
  episodeBriefs  EpisodeBrief[]
  
  // 新增配置字段
  episodeNamingPattern String?  // 剧集命名模式，如 "第{n}集：{title}"
  targetEpisodeCount   Int?     // 计划总集数
  
  // 虚拟分季配置（JSON，无需 Season 独立表）
  seasonConfigs        String?  // JSON: { 1: { theme: "起源", targetEpisodes: 6 }, 2: { ... } }
}

model Episode {
  // ... 现有字段 ...
  
  // 新增可选字段（用于虚拟分组）
  seasonNumber  Int?     @default(1)  // 可选季号，用于 UI 分组
  arcName       String?               // 可选故事弧名称（如："复仇篇"）
}
```

> [!TIP]
> 这种设计允许：
> - 短篇系列直接忽略 `seasonNumber`，保持简单
> - 长篇系列设置 `seasonNumber`，UI 自动按季分组
> - `seasonConfigs` 可选配置每季的主题和目标集数

### 3.3 SeriesStoryTemplate 与 EpisodeBrief 的关系

现有的 `SeriesStoryTemplate` 模型保留，但职责明确区分：

| 模型 | 用途 | 性质 |
|------|------|------|
| **SeriesStoryTemplate** (现有) | 可复用的剧本结构模板 | 模板库 - 多次复用 |
| **EpisodeBrief** (新增) | 具体剧集的规划 | 实例计划 - 一次性 |

**工作流关系：**

```
SeriesOutline ──▶ AI 生成 EpisodeBrief 时可选择应用 ──▶ SeriesStoryTemplate
                                    │
                                    ▼
                              EpisodeBrief (应用模板结构 + 填充具体内容)
```

**建议简化 SeriesStoryTemplate：**

```prisma
model SeriesStoryTemplate {
  id           String   @id @default(cuid())
  seriesId     String
  name         String   // 模板名称（如："悬疑开场"、"转折点"）
  description  String?  // 描述
  genre        String?  // 适用类型
  structure    String?  // JSON: 场景骨架/结构指导
  toneGuidance String?  // 基调指导
  
  // 以下字段可移除或合并到其他模型：
  // requiredCharacters → 移到 EpisodeBrief.focusCharacters
  // forbiddenElements  → 移到 SeriesBible.narrativeRules
  // lengthGuidance     → 由 Episode.targetDuration 控制
  // examplePrompt      → 实际使用率低，可删除
}
```


---

## 四、功能模块设计

### 4.1 系列圣经编辑器

```
┌───────────────────────────────────────────────────────────┐
│ 系列圣经 - 《神秘小镇》                                      │
├───────────────────────────────────────────────────────────┤
│ Tabs: [世界观] [核心主题] [叙事规则] [时间线]                  │
├───────────────────────────────────────────────────────────┤
│                                                           │
│  世界观设定                                                │
│  ┌─────────────────────────────────────────────────────┐ │
│  │ 时代：现代（2020年代）                                │ │
│  │ 地点：美国东北部虚构小镇 Ravenswood                   │ │
│  │ 特点：表面平静，暗藏超自然现象                         │ │
│  └─────────────────────────────────────────────────────┘ │
│                                                           │
│  社会规则                                                  │
│  ┌─────────────────────────────────────────────────────┐ │
│  │ • 镇民对超自然事件保持沉默                            │ │
│  │ • 创始家族拥有隐秘影响力                              │ │
│  │ • 外来者往往成为调查的催化剂                          │ │
│  └─────────────────────────────────────────────────────┘ │
│                                                           │
└───────────────────────────────────────────────────────────┘
```

### 4.2 剧情线追踪面板

```
┌───────────────────────────────────────────────────────────┐
│ 剧情线追踪                                   [+ 新建线索]   │
├───────────────────────────────────────────────────────────┤
│                                                           │
│  主线剧情                                                  │
│  ┌─────────────────────────────────────────────────────┐ │
│  │ 🔴 失踪少女之谜           状态: developing            │ │
│  │    S01E01 埋设 → S01E03 推进 → S01E06 揭示（待）      │ │
│  │    涉及角色: Sarah, Detective Mike                   │ │
│  ├─────────────────────────────────────────────────────┤ │
│  │ 🟡 镇长的秘密             状态: setup                │ │
│  │    S01E02 埋设                                       │ │
│  │    涉及角色: Mayor Wilson                            │ │
│  └─────────────────────────────────────────────────────┘ │
│                                                           │
│  角色线                                                   │
│  ┌─────────────────────────────────────────────────────┐ │
│  │ 🟢 Sarah 的信任问题        状态: developing          │ │
│  │    ●──●──●──○──○  (3/5 进度)                        │ │
│  └─────────────────────────────────────────────────────┘ │
│                                                           │
└───────────────────────────────────────────────────────────┘
```

### 4.3 重复检测与变奏建议

当创建新场景或情节时：

```
┌───────────────────────────────────────────────────────────┐
│ ⚠️ 相似内容检测                                            │
├───────────────────────────────────────────────────────────┤
│                                                           │
│  您正在创建的场景与以下内容相似：                            │
│                                                           │
│  📍 S01E02 - 咖啡店对峙                                    │
│     相似度: 78%                                           │
│     相似点: 两角色在公共场所激烈争吵                        │
│                                                           │
│  建议变奏：                                                │
│  ┌─────────────────────────────────────────────────────┐ │
│  │ 🔄 视角变换: 改用旁观者视角展示冲突                    │ │
│  │ ⬆️ 赌注升级: 增加第三方在场，提高社会压力              │ │
│  │ 🌍 场景转换: 改在私密空间进行，展现不同动态            │ │
│  │ 🎭 情绪反转: 让通常激烈的角色保持冷静                  │ │
│  └─────────────────────────────────────────────────────┘ │
│                                                           │
│  [忽略继续] [采纳建议] [查看原场景]                         │
└───────────────────────────────────────────────────────────┘
```

### 4.4 剧集连贯性仪表盘

```
┌─────────────────────────────────────────────────────────────────┐
│ 系列连贯性仪表盘 - 《神秘小镇》第一季                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  剧集进度                                                       │
│  E01 ████████ E02 ████████ E03 ████▓▓▓▓ E04 ▓▓▓▓▓▓▓▓ E05 ░░░░░░░│
│  完成        完成         制作中       待开始        待开始     │
│                                                                 │
│  ┌──────────────────────┬──────────────────────────────────────┐│
│  │ 剧情线状态            │ 角色弧线进度                         ││
│  │                      │                                      ││
│  │ ● 主线1: 进行中 (40%) │ Sarah: ●●●○○ (60%)                  ││
│  │ ● 主线2: 埋设中       │ Mike:  ●●○○○ (40%)                  ││
│  │ ○ 支线1: 待回收       │ Mayor: ●○○○○ (20%)                  ││
│  │ ✓ 支线2: 已解决       │                                      ││
│  └──────────────────────┴──────────────────────────────────────┘│
│                                                                 │
│  ⚠️ 警告                                                        │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ • E01 中 Sarah 声称不认识 Mike，但 E03 暗示他们是旧识        ││
│  │ • 伏笔"镇长的信"已超过 2 集未提及，考虑回收或强化             ││
│  │ • 角色 "Officer Tom" 在 E02 后未再出现                       ││
│  └─────────────────────────────────────────────────────────────┘│
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 五、技术实现路径

### 5.1 实现优先级

| 阶段 | 功能 | 复杂度 | 价值 |
|------|------|--------|------|
| **P0** | PlotThread 模型与基础CRUD | 中 | 高 |
| **P0** | 角色状态快照 | 低 | 高 |
| **P1** | 系列圣经编辑器 | 中 | 中 |
| **P1** | 时间线管理 | 中 | 高 |
| **P2** | 重复检测系统 | 高 | 中 |
| **P2** | 连贯性检查与警告 | 高 | 高 |
| **P3** | AI辅助变奏建议 | 高 | 中 |

### 5.2 API 设计

```typescript
// 剧情线 API
POST   /api/series/{id}/plot-threads          // 创建剧情线
GET    /api/series/{id}/plot-threads          // 获取所有剧情线
PATCH  /api/series/{id}/plot-threads/{tid}    // 更新剧情线状态
DELETE /api/series/{id}/plot-threads/{tid}    // 删除剧情线

// 剧情线-剧集关联
POST   /api/plot-threads/{tid}/episodes       // 关联剧集
GET    /api/episodes/{id}/plot-threads        // 获取剧集涉及的剧情线

// 角色状态
GET    /api/characters/{id}/state-history     // 获取角色状态历史
POST   /api/episodes/{id}/snapshot-states     // 为剧集创建状态快照

// 时间线
GET    /api/series/{id}/timeline              // 获取系列时间线
POST   /api/series/{id}/timeline              // 添加时间线事件

// 连贯性检查
POST   /api/series/{id}/consistency-check     // 运行连贯性检查
GET    /api/series/{id}/consistency-report    // 获取检查报告
```

### 5.3 集成点

```mermaid
graph TD
    subgraph 故事生成流程
        SG[Story Generation] --> PC[PlotThread Check]
        PC --> SC[Similarity Check]
        SC --> CS[Character State Update]
        CS --> TE[Timeline Event Add]
    end
    
    subgraph 验证流程
        VF[Verification] --> CC[Consistency Check]
        CC --> TR[Timeline Validation]
        TR --> CR[Contradiction Report]
    end
```

---

## 六、用户体验流程

### 6.1 新系列创建流程

```
1. 创建系列 → 填写基础信息
2. 配置系列圣经
   ├── 世界观设定
   ├── 核心主题
   └── 叙事规则
3. 定义主要角色（SeriesCharacter）
4. 定义主要场景（SeriesLocation）
5. 规划主线剧情（PlotThread）
6. 创建第一集（Episode）
   └── 自动继承系列资产和设置
```

### 6.2 新剧集创建流程

```
1. 在系列下创建新剧集
2. 选择要推进的剧情线
3. 查看角色当前状态快照
4. 编写剧集故事
   ├── 自动检测与已有内容相似度
   └── 提示待回收的伏笔
5. 完成后更新：
   ├── 剧情线状态
   ├── 角色状态快照
   └── 时间线事件
```

---

## 七、后续迭代

1. **AI 辅助功能**
   - 自动检测剧情矛盾
   - 智能变奏建议
   - 伏笔回收提醒
   
2. **协作功能**
   - 多编剧协作
   - 剧情线分配
   - 版本对比

3. **导出功能**
   - 系列圣经文档导出
   - 剧情线表格导出
   - 时间线可视化导出

---

## 八、总结

本设计方案通过以下机制解决多剧集故事的核心挑战：

| 挑战 | 解决方案 |
|------|----------|
| **一致性** | 系列圣经定义世界规则 + 角色状态快照追踪 |
| **连贯性** | 剧情线管理 + 时间线验证 + 连贯性检查器 |
| **避免重复** | 已使用元素库 + 相似度检测 + 变奏建议 |

这些功能将与现有的 Series/Episode 架构无缝集成，渐进式增强 Storia 的长篇故事创作能力。

---

## 九、系列级自动生成设计

### 9.1 现有流程 vs. 系列扩展

```
现有单剧集流程:
  Story (rawText)  ──AI解析──▶  Scenes[]  ──AI分镜──▶  Panels[]

系列层级扩展:
  SeriesOutline  ──AI拆分──▶  EpisodeBrief[]  ──AI展开──▶  Story
       │                           │                        │
       ▼                           ▼                        ▼
  PlotThreads[]             剧集规划预览              (现有单集流程)
```

### 9.2 新增数据模型

```prisma
// 系列大纲 - 顶层输入
model SeriesOutline {
  id           String   @id @default(cuid())
  seriesId     String   @unique
  series       Series   @relation(fields: [seriesId], references: [id], onDelete: Cascade)
  
  logline      String   // 一句话概念
  genre        String?  // 类型
  targetLength Int?     // 目标集数
  rawOutline   String?  // 大纲原文
  parsedArcs   String?  // JSON: 解析后的故事弧线
  
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}

// 剧集规划 - AI 从大纲生成
model EpisodeBrief {
  id           String   @id @default(cuid())
  seriesId     String
  episodeId    String?  // 关联的实际剧集
  
  episodeNumber Int
  title        String?
  synopsis     String   // 本集剧情概要
  goal         String?  // 本集叙事目标
  hook         String?  // 开场钩子
  cliffhanger  String?  // 结尾悬念
  
  plotThreadActions String? // JSON: [{ threadId, action }]
  focusCharacters   String? // JSON: 本集主要角色
  characterMoments  String? // JSON: 角色关键时刻
  
  status       String   @default("draft") // draft | approved | generated

  @@index([seriesId, episodeNumber])
}
```

### 9.3 两阶段生成流程

**阶段一：从大纲到剧集规划**

```
用户输入系列大纲
       │
       ▼
┌──────────────────────────────────────┐
│ AI 分析大纲                          │
│ • 提取核心冲突与主题                  │
│ • 识别主要角色                       │
└──────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│ AI 生成剧情线                        │
│ • 主线 (1-2条)                       │
│ • 角色线 (每主角1条)                  │
│ • 支线 (2-3条)                       │
└──────────────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│ AI 规划剧集分布                       │
│ • 每集 EpisodeBrief                  │
│ • 剧情线分配                         │
│ • 角色焦点轮换                        │
└──────────────────────────────────────┘
       │
       ▼
用户审核 → 批量生成 Episodes
```

**阶段二：从剧集梗概到完整故事**

```
选择 EpisodeBrief
       │
       ▼
┌──────────────────────────────────────┐
│ 上下文注入                           │
│ • 前集回顾摘要                       │
│ • 待推进剧情线                       │
│ • 角色当前状态                       │
│ • 待回收伏笔                         │
└──────────────────────────────────────┘
       │
       ▼
AI 生成完整 Story.rawText
       │
       ▼
进入现有流程: Story → Scenes → Panels
       │
       ▼
完成后自动更新:
• 剧情线状态
• 角色状态快照
• 时间线事件
```

### 9.4 UI 概念

**系列规划界面**
- 核心概念 (Logline) 输入
- 系列大纲编辑器
- [AI 生成剧集规划] 按钮
- 剧集卡片网格预览（显示各集剧情线分布）

**单集详情编辑**
- 剧情概要编辑
- 本集目标清单
- 焦点角色选择
- 剧情线动作配置（埋设/推进/回收）
- [生成完整故事] 按钮

### 9.5 生成层级总览

| 层级 | 输入 | AI 任务 | 产出 |
|------|------|---------|------|
| **系列** | 大纲/Logline | 规划剧情线 + 拆分剧集 | EpisodeBrief[], PlotThread[] |
| **剧集** | EpisodeBrief + 上下文 | 展开完整故事 | Story.rawText |
| **场景** | Story | 解析场景结构 | Scene[] |
| **分镜** | Scene | 生成分镜 | Panel[] |

这种**渐进式细化**设计从宏观到微观逐步展开，通过上下文注入确保跨集连贯性。
