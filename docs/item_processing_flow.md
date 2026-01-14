# 物品 (Item) 处理完整流程

本文档详细说明了系统中物品（Item）从 AI 分析到存储、关联及返回的完整处理过程。

## 1. AI 分析与提取 (AI Extraction)
**位置**: `src/lib/ai/story/itemAnalysis.ts`

- **输入**: 完整的剧本/故事文本。
- **上下文注入**: 如果剧集属于某个系列，系统会将**系列物品库 (Series Items)** 的列表（名称和描述）注入到 Prompt 中。
- **Prompt逻辑**:
    - 要求 AI 提取所有重要的道具、物品。
    - 要求 AI 对比系列物品库，如果发现匹配（同名或别名），必须在 `seriesItemRef` 字段中返回系列物品的名称。
    - 要求 AI 推断物品类型 (`type`) 和详细的外观描述 (`appearance`)。
- **输出**: JSON 格式的 `AnalyzedItem` 列表。

## 2. 流程编排 (Orchestration)
**位置**: `src/lib/ai/storyEngine.ts` (`parseStory`)

- 调用 `analyzeItems` 获取物品列表。
- 此步骤在 `analysisCharacters` 之后，`splitScenes` 之前执行。
- 提取出的 `items` 数据随后被传递给 `StoryService` 进行存储。

## 3. 数据持久化 (Persistence & Binding)
**位置**: `src/lib/services/storyService.ts` (`saveParsedStory` -> `createItems`)

系统接收 AI 分析出的 `items` 列表，并执行以下步骤：

1.  **遍历列表**: 对每一个分析出的物品进行处理。
2.  **系列绑定 (Series Binding)**: 尝试将新物品与系列物品库关联。匹配优先级如下：
    1.  **显式引用 (`Explicit Ref`)**: AI 在分析阶段明确指出的 `seriesItemRef`。
    2.  **精确名称匹配 (`Exact Name`)**: 物品名称与系列物品完全一致。
    3.  **模糊名称匹配 (`Fuzzy Match`)**: 计算编辑距离 (Levenshtein Distance)，在阈值范围内匹配最相似的系列物品。
3.  **创建记录**: 在数据库中创建 `EpisodeItem` 记录。
    - **继承**: 如果绑定成功，新物品会自动继承系列物品的图片 (`imageUrl`, `imageData`, `thumbnailUrl`)，并将 `isConfirmed` 设为 `true`。
    - **独立**: 如果未绑定，则创建一个新的独立物品。

## 4. 场景关联 (Scene Association)
**位置**: `src/lib/services/storyService.ts` (`createScenesAndPanels`)

在创建场景 (`Scene`) 时，系统会自动检测该场景包含哪些物品：

1.  **文本构建**: 将当前场景的**名称**、**描述**、**设定 (Setting)** 以及该场景下所有分镜 (`Panel`) 的**动作**、**对白**合并成一段完整的文本。
2.  **匹配检测**: 遍历本集所有的 `EpisodeItem`，检查物品名称是否出现在上述文本中（忽略大小写）。
3.  **建立关联**: 如果名称存在，则在数据库层面将该 `EpisodeItem`关联到 `Scene` (`items: { connect: ... }`)。

## 5. 结果返回 (Response)
**位置**: `src/lib/taskHandlers/story.ts` (`handleStoryParsingTask`)

- 任务完成后，系统构建 `completionResult` 对象。
- **Fix Update**: 系统现在会将创建的所有 `newItems` (即 `EpisodeItem` 列表) 包含在返回结果中。
- 前端 UI 接收到此结果后，会在成功对话框或“新资产”列表中展示这些物品。

## 6. 图片生成 (Image Generation)
**位置**: `src/lib/taskHandlers/image/itemRef.ts` (`processItemRefTask`)

用户可以为物品生成或重新生成参考图：
1.  **触发**: 用户点击生成按钮，创建 `ITEM_REF` 类型的异步任务。
2.  **生成**: 任务调用 `generateItemImage`，结合物品描述、类型和剧集风格 (`StyleContext`) 生成图片。
3.  **保存**:
    - 图片保存到文件系统。
    - 生成缩略图。
    - 更新 `EpisodeItem` 的 `imageUrl`, `thumbnailUrl`。
    - `isConfirmed` 设为 `false`（如果逻辑需要用户确认）或 `true`。当前逻辑是直接更新并覆盖。

## 7. 资产晋升 (Promotion)
**位置**: `src/app/api/episodes/[id]/items/[itemId]/promote/route.ts`

将本集特有的物品提升为系列通用资产：
1.  **校验**: 检查是否已存在同名的 `SeriesItem`。
2.  **创建**: 将 `EpisodeItem` 的数据（名称、描述、图片等）复制，创建一个新的 `SeriesItem`。
3.  **链接**: 将原 `EpisodeItem` 的 `seriesItemId` 指向新创建的 `SeriesItem`，建立关联。

## 8. 数据同步 (Synchronization)
**位置**: `src/app/api/episodes/[id]/items/[itemId]/sync-from-series/route.ts`

当系列资产更新后，可以同步回单集物品：
1.  **触发**: 用户点击“同步”按钮（通常当检测到系列资产有更新时）。
2.  **覆盖**: 使用关联的 `SeriesItem` 的最新数据（名称、描述、图片）覆盖 `EpisodeItem` 的对应字段。

## 9. 更新与维护 (Update & Maintenance)
**位置**: `src/app/api/episodes/[id]/items/[itemId]/route.ts`

用户可以手动编辑物品信息：
- 支持更新名称、描述、分类。
- 支持手动上传或更改图片 (`imageUrl`)。
- 删除物品时，系统会检查是否有分镜或场景正在引用该物品，如果有则禁止删除，保证数据一致性。

## 10. 缺失功能与改进点 (Gap Analysis & Improvements)

经过代码审查，发现以下潜在的改进空间：

### A. 图片生成 (Image Generation)
- **单一视图**: 目前 `generateItemImage` 仅生成单张概念图。相比角色 (`Character`) 支持 "Reference Sheet" (三视图)，物品缺乏多角度参考，可能导致分镜中物品一致性不足。
- **缺乏编辑功能**: 角色支持 `editReferenceImage` (基于指令修改)，但物品没有对应的修改/微调功能。如果生成结果不完美，用户只能重新生成。
- **一致性检查**: 缺乏像角色那样的 "Consistency Check" 机制。

### B. 自动化与同步 (Automation & Sync)
- **被动同步**: 目前同步依赖用户手动触发 (`sync-from-series`)。如果系列资产更新（例如重新设计了“核心道具”），旧剧集中的对应物品不会自动更新，可能导致新旧分镜风格不统一。
- **缺乏使用统计**: `UsedElements` API 目前主要追踪情节/对白元素，尚未深入整合 `SeriesItem` 的使用频率统计。

### C. 关联精度
- **关键词匹配**: 场景关联 (`createScenesAndPanels`) 主要依赖文本关键词匹配。对于名称通用的物品（如 "手机", "剑"），容易产生误报或漏报。建议引入更智能的语义匹配或在 AI 分析阶段直接通过 ID/Ref 关联。
