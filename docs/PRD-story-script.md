# Story-to-Script PRD & 详细设计

## PRD：分镜前的剧本生成

### 背景
- 当前 `parseStory`（`src/lib/ai/storyEngine.ts`）直接将用户输入的故事文本解析为场景/分镜 JSON，结果动作被“压扁”，很多台词/情节被省略，导致分镜缺少叙事张力。
- 需要在分镜生成前增加一个“剧本输出”阶段，用更细粒度的 beat/台词文本为 AI 提供素材，从而避免原始故事被过度简化。

### 目标
1. 生成一段结构化剧本（Beat list/简短场景描述）供分镜模型参考。
2. 保证剧本能还原原始故事中的关键情节和角色互动，并输出可引用的片段，用于 `evidenceRefs`。
3. 保留可调节的“细节等级”参数，让产品或创作者在必要时提升剧本详细度。

### 核心需求
| 编号 | 描述 |
| --- | --- |
| PRD-SS-1 | 接收故事输入，返回至少 3-5 个 beat 或小剧场副本，包含动作、心理与对话。 |
| PRD-SS-2 | 允许指定细节等级（低-中-高），影响每个 beat 的文字长度与可视描述。 |
| PRD-SS-3 | 生成输出应便于 LLM 直接提取 `evidenceRefs`（即每条 beat 都保留可引用的原文片段）。 |
| PRD-SS-4 | `parseStory` 的输入可同时带入原始故事 + 生成剧本，指令中需说明“以剧本丰富视觉，但不得违背原始内容”。 |

## 详细设计

### 1. flow 概览
```
用户故事 -> scriptGenerator (detailLevel) -> 可选剧本文本 -> parseStory 提示
```

### 2. 新增模块
- `src/lib/ai/scriptGenerator.ts`
  - 导出 `generateScript(storyText: string, options?: { detailLevel?: 'low' | 'medium' | 'high'; tone?: string; })`.
  - 内部调用 `buildContentArray` + `genAI.models.generateContent`（可复用 `storyEngine` 的基础设施）。
  - Prompt 模板应要求：分段（Beat 1/2..）、包含角色、动作、情绪、对话、时空、以便后续 `evidenceRefs` 直接复制。
  - 返回结构 `{ scriptText: string; beats: Array<{ id: string; content: string; }>; }` 便于调用方记录引用。

### 3. `parseStory` 调整
1. 接口扩展：`options.scriptText?: string; options.scriptBeats?: Array<{ id: string; content: string; }>;`
2. Prompt 中加段落：
   ```
   附带剧本：${scriptText || '无'}
   使用说明：以该剧本丰富画面描述，但不要违背原故事文本。
   ```
3. 当 `options.scriptBeats` 提供时，可在 `evidenceRefs` 要求中追加表格引用（例如 `E-beat-01`），方便 trace。

### 4. 细节等级控制
- `scriptGenerator` 接受 detailLevel 默认 `medium`。
- Prompt 提示通过附加 `“- detail level: ${detailLevel}”` 让模型输出更宽泛或紧凑。
- 可在 UI（`VideoAudioTab`？）后续暴露选择项，或由场景类型决定（动作场景默认 `high`）。

### 5. 示例 beats
- 每个 beat 由 `id`（例如 `beat-01`）、`title`、`summary`、`dialogue`、`emotion`、`reference`（可直接用于 `evidenceRefs`）组成。示例：
  ```
  Beat ID: beat-01
  Title: “午夜封锁线”
  Summary: “萤火虫般的灯光中，主角悄悄翻越栏杆，脚步被雨水拍打的节奏掩盖。”
  Dialogue: “主角：‘只剩下两分钟。’”
  Emotion: “紧张但决定坚定”
  Reference: “雨水把巷道刷成黑镜，他在闸门后缩成一团，听着警笛渐近。”
  ```
- 这类结构可直接被 `parseStory` 引用为 `evidenceRefs`，并帮助视觉分镜明确情绪、镜头节奏、台词断点。
- 每条 beat 应保持 60-100 字，包含可直接搬运的原文（原故事/剧本片段）以便 traceability。

### 6. 细节等级预设
- `low`：3-4 个 beat，描述侧重大节奏（场景、核心目标、主要情绪），每个 beat ≈40-60 字；适用于 storyboard 快速迭代或 tyd 描述。
- `medium`：5-6 个 beat，加入简短对话、角色心理、光线/动作的关键词，每 beat ≈60-80 字；默认工作流。
- `high`：7+ 个 beat，包含具体动作、人物肢体细节、场景构图建议，可选附加“镜头角度”字段，字数可达 90-120；适用于关键情节或动作戏。
- 预设可通过 `detailLevel` 控制，也可在 UI 中为特定场景类型（例如“动作”、“情绪戏”）设定默认值。
- 预设文档中要明确告诉 `scriptGenerator` 所需的字段数量与长度，以便 prompt 里直接拷贝模板。

### 7. UI 控制建议
- 在 `VideoAudioTab.tsx` 的剧本/镜头生成区域加入“剧本细节等级”下拉（low/medium/high），默认 `medium`。
- 下拉变化对应 `parseStory` 及 `scriptGenerator` 所传 `detailLevel`，并展示简短说明（例：`high` 保留更多对话，适用于动作/情绪高潮）。
- 可额外提供“自动根据场景类型选择”开关：当剧情标签为“Combat”或“Showdown”时切换到 `high`，平常或 recap 场景保持 `medium`。
- UI 上把 `scriptText` 与 `storyText` 的输入区分开，增加勾选项“仅使用剧本丰富画面（保持原故事）”以引导分镜设计师理解 data flow。
- 控件旁提供“参考 beats”预览区域（只读），从 `generateScript` 返回的 beats 自动渲染标题/关键词，方便复查。

### 8. 上游调用
- 所有生成分镜的入口（如 `src/app/api/episodes` 等）在调用 `parseStory` 前，可先调用 `generateScript`。
- 需要在调用链中明确文档保存路径，确保 `scriptText` 和 `beats` 可归档（可直接写入 `docs/` 相关文档或数据库）。

### 9. 保存与交付
- 在工具文档（如 `docs/PRD-0.8.md`）中新增“剧本生成层”小节，指明新模块的职责。
- 当前变更的设计备份于本文件，供 PM/设计/研发查阅。

## 验证与下一步
1. 写一个示例故事（例如：短篇剧情）并生成剧本 + 分镜，对比现有结果，确认细节提升。
2. 更新 `parseStory` 单元测试（如增加故事文本 + 剧本样本）。
3. 视需要在 UI 中加入“剧本细节等级”控制，并在 `docs/VideoWorkflow.md` 记录操作者使用指南（如果该文档存在，可创建新章节）。
