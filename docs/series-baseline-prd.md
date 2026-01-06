# 系列跨集基线 PRD（角色/场景之外）

## 目标
- 在系列层统一视觉/音频/文案/生产配置基线，剧集继承可覆盖，避免多集漂移。
- 提供简单操作：创建系列 → 配置基线 → 新建/同步剧集 → 生成/校验。

## 范围
- 系列级基线项：视觉、声音、配乐/SFX、道具符号、镜头语言、术语/文案、生产配置锁定、QA 检查。
- 继承/覆盖：剧集默认继承系列；剧集可覆盖（锁定项除外）；同步工具补链缺失。
- 管控：删除/变更系列资产有引用时阻断或提示。

## 数据模型（字段级）
- Series（可空字符串或 JSON）：
  - 视觉：`stylePreset`, `styleDetail`, `globalNegativePrompt`, `colorPalette`(JSON palette/name/hex[]), `lightingStyle`, `textureStyle`
  - 声音：`narratorVoiceConfig`(JSON: VoiceConfig), `ttsModel`(enum)，`dialogueRules`(JSON: {speed, emotion, fillerWordsBlocked?})
  - 配乐/SFX：`bgmConfig`(JSON: {themes:[{mood,trackId?}], ducking:{enabled,amount}, transitionRules}), `sfxStyle`(JSON: {fontStyle, placementRules})
  - 道具/符号：`propsConfig`(JSON list: {name, description, imageUrl?, negativePrompt?})
  - 镜头语言：`cameraLanguage`(JSON: {preferredShots[], forbiddenShots[], rhythmTags[], transitions[]})
  - 术语/文案：`terminology`(JSON: {glossary:[], bannedWords:[], names:[]}), `toneGuideline`(string)
  - 生产锁：`productionLocks`(JSON: {imageGenModel?, videoModel?, resolution?, highFidelityMode?, thresholds:{similarity,color,continuity}, defaultAspectRatio?})
  - QA 检查：`qaChecks`(JSON: {mustCheck: ["color","logo"], thresholds:{color:0.8,...}})
- Project：已有 `seriesId/episodeNumber`；可选存继承快照 `inheritedConfig`（对比用）。
- Scene：`seriesLocationId` 已有；Character：`seriesCharacterId` 已有。
- 可选表：`SeriesProp`（道具结构化）若 JSON 不够用。

## API 规格
- `POST/GET/PATCH /api/series`：接受/返回上述字段；`DELETE` 需无剧集/资产引用。
- `GET /api/series/{id}`：含 characters/locations、projects 列表及基线字段。
- `POST /api/projects`：接收 `seriesId`，创建时默认写入系列基线（可存快照）。
- `PATCH /api/projects/{id}`：允许覆盖继承字段；若被系列锁定则拒绝或提示。
- `POST /api/projects/{id}/sync-series`：补全缺失角色+基线空值，不覆盖已有值。
- 生成/解析 handler：按继承规则合并参数输出给 prompt/TTS/视频/QA。

## 继承与锁定规则
- 读取顺序：剧集覆盖 > 系列值 > 默认。
- 锁定项（productionLocks/highFidelityMode）：系列锁定后，剧集同字段写操作被拒绝或提示“被系列锁定”，UI 禁用。
- 同步：仅填充剧集空值/未绑定项；遇锁定冲突提示不改写。
- 变更传播：系列锁定更新只影响新剧集；老剧集需手动“同步系列基线”确认。

## 前端/UI
- 系列设置页：分组表单（视觉/声音/配乐/道具/镜头/术语/生产锁/QA），JSON 字段提供示例或简易编辑。
- 剧集创建：选择系列时展示继承基线摘要（模型/分辨率/风格/旁白/BGM）。
- 剧集详情：显示系列名+集数；显示锁定字段（禁用+提示）；按钮“同步系列基线”“同步系列角色”。
- 场景/角色详情：显示系列绑定来源；删除/解绑前提示引用。
- 列表卡片：显示系列名称/集数；可加“锁定”标识提示生产锁。

## 生成/QA 流程整合
- Prompt：合并 stylePreset/detail、globalNegativePrompt、colorPalette/lighting/texture、props/terminology；镜头语言用于镜头选择；道具/符号自动拼入。
- 音频：旁白 voiceConfig/ttsModel/对话规则回落到系列。
- 视频：productionLocks 模型/分辨率/highFidelityMode 应用到生成配置。
- QA：阈值与 mustCheck 取系列锁定；若锁定，剧集不可调低。

## 阻断/安全
- 删除 Series/SeriesCharacter/SeriesLocation/SeriesProp 时有引用返回 400，提示原因。
- 更新系列锁定项提示可能影响已存在剧集，不自动覆盖。

## 验收测试
1) 创建系列并设置基线，创建剧集默认继承。
2) 同步接口补全空值，不改已有值。
3) 生成请求日志含系列基线（prompt/模型/阈值）。
4) 删除被引用的系列资产返回 400，文案正确。
5) 锁定字段：系列锁定模型/分辨率后，剧集更新被拒或提示锁定，UI 禁用。
6) Scene 解析绑定 seriesLocationName 成功，删除 location 被阻断。

## 后续迭代
- 基线版本化与差异视图。
- 漂移检测报告。
- JSON 基线的表单化/模板导入。 
