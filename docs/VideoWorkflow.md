# 视频工作流程指南

## 故事 → 剧本 → 分镜

1. **源故事** – 起草或导入描述场景、目标和情感冲突的散文。保持段落清晰，以便上游的剧本生成器能够解析节拍（beats）。
2. **剧本生成** – 从 `src/lib/ai/scriptGenerator.ts` 调用 `generateScript(storyText, { detailLevel, representationType, tone })`。提示词强制执行节拍模板（`id/title/summary/dialogue/emotion/reference/cameraHint/note`），并根据所选的 `ScriptDetailLevel`（`low`、`medium`、`high`）调整节拍的数量和长度。
3. **引用节拍** – 返回的 `scriptText` 和 `beats` 输入到 `parseStory`：`scriptText` 附加到提示词中，每个节拍的 `reference` 可以成为 `evidenceRefs` 条目，这样分镜就能追溯到输入的散文。
4. **解析** – `parseStory`（位于 `src/lib/ai/storyEngine.ts`）现在接受 `scriptText`、`scriptBeats` 和 `scriptDetailLevel`。提示词明确指示解析器"使用剧本来丰富视觉效果，但不与故事矛盾"，节拍列表以项目符号引用的形式呈现，这样生成的场景/面板可以引用 `E-beat-xx` ID。

## 细节等级控制

- `low` – 3-4 个节拍，专注于节奏和目标（每个约 40-60 字），适合快速迭代。
- `medium` – 5-6 个节拍，平衡动作、心理和少量对话（每个约 60-80 字）。这是默认的编辑器设置，与 `VideoAudioTab`/`StoryEditorToolbar` 选择器匹配。
- `high` – 7+ 个节拍，包含明确的动作、构图提示、镜头建议（每个约 90-120 字）。用于动作或情感高潮；当场景的流派标签为"战斗"（Combat）或"对决"（Showdown）时，UI 可以自动切换到 `high`。
- 更改等级会同时更新剧本生成器和 `parseStory` 选项；`useScriptDetailLevel` hook 会为每个剧集持久化选择，并为 `VideoAudioTab.tsx` 和 `StoryEditorToolbar.tsx` 中的 `CompactSelect` 组件提供支持。

## UI 和操作员注意事项

- "剧本细节等级"控件出现在主编辑工具栏和视频/音频标签页中。它在工具提示中说明了节拍数量，以便创作者了解他们能得到什么。
- 在选择器旁边提供一个"引用节拍预览"区域（从 `generateScript` 结果渲染），以便编辑器在解析前验证前几个 `title` + `summary` 对。
- 可选切换开关："根据场景类型自动设置细节等级"（战斗 → `high`，回顾 → `medium`）和"仅使用剧本来丰富视觉效果（保持故事文本不变）"。
- 解析后，将 `scriptText`/`beats` 与剧集故事记录一起存储，以便下游使用者（例如，分镜绘画师或配音导演）可以查看生成分镜时使用的相同节拍。

## 验证清单

1. 生成一个示例故事，运行 `generateScript` + `parseStory`，并确认 `beat.reference` 片段在解析的场景/面板中显示为 `evidenceRefs`。
2. 更新验证 `parseStory` 接受 `scriptText/scriptBeats` 的单元测试，如果缺失则添加新的测试。
3. 保持本指南与未来的 UI 变更（例如，细节等级预设、新的切换开关）同步，以便创作者始终了解剧本和分镜层的对齐方式。
