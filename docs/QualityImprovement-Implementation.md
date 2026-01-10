# Story-to-Video 质量改进实施总结

## 实施日期
2025-01-10

## 目标
通过添加多层次的质量控制机制，提升从 Story → Beat → Panel → Action → Video 的整体质量链路。

## 已实施功能

### Phase 1: 核心质量控制 (P0)

#### 1. Beat 质量验证层
**文件**: `src/lib/ai/scriptGenerator.ts`

**功能**: `validateBeatQuality()`
- 验证 beats 的必需字段（summary、title）
- 检查 summary 长度（至少 40 字符）
- 检查 reference 片段长度（如果存在，至少 30 字符）
- 验证视觉提示（cameraHint 或关键词匹配）
- 返回通过/失败的 beats 列表和详细失败原因

**集成点**: `src/lib/taskHandlers/story.ts:248-270`
- 在 script generation 后自动验证
- 如果至少 70% beats 通过，使用验证后的 beats
- 如果失败率过高，保留所有 beats 但记录警告

#### 2. Action 质量评估与自动扩展
**文件**: `src/lib/ai/storyEngine.ts`

**功能**: 
- `assessActionQuality()` - 评估 action 描述质量（0-1 分数）
  - 评分维度：长度、视觉细节、运动描述、氛围
  - 质量分数 < 0.7 时标记需要扩展
- `expandPanelActionIfNeeded()` - 智能判断并自动扩展
  - 根据质量评估决定是否扩展
  - 低质量 actions 自动调用 AI 扩展

**集成点**: `src/lib/taskHandlers/story.ts:340-369`
- 在 parseStory 生成 panels 后自动评估所有 actions
- 对低质量 actions 自动扩展

#### 3. 模板降级策略
**文件**: `src/lib/ai/storyEngine.ts`

**功能**: `expandWithTemplate()`
- 当 AI 扩展失败时，使用基于模板的扩展
- 支持多种模板类型：
  - 对话场景模板
  - 动作场景模板
  - 情绪场景模板
  - 场景环境模板
- 在 `expandPanelAction()` 的错误处理中自动调用

**降级流程**:
```
AI 扩展失败 → 尝试 sanitize 并重试 → 仍失败 → 使用模板扩展
```

### Phase 2: 提示词优化与验证 (P1)

#### 4. 分层提示词策略
**文件**: `src/lib/ai/storyEngine.ts`

**实现**: `buildScriptReferenceSection()` 函数增强
- 根据 `detailLevel` 调整提示词强度
- **low**: beat 影响权重 30%，允许灵活调整
- **medium**: beat 影响权重 60%，重点参考
- **high**: beat 影响权重 90%，严格遵循
- 在提示词中明确说明每个等级的期望行为

#### 5. Beat-Panel 映射验证
**文件**: `src/lib/story/beatSceneMapping.ts`

**功能**: `validateBeatPanelMapping()`
- 验证所有 beats 是否被至少一个 panel 的 `evidenceRefs` 引用
- 检查每个 scene 是否有对应的 beat 引用（除了第一个场景）
- 识别未使用的 beats 和缺少 beat 引用的 scenes
- 返回验证结果和详细问题列表

**集成点**: `src/lib/taskHandlers/story.ts:310-338`
- 在 parseStory 完成后调用验证
- 记录警告但不阻止流程继续

#### 6. 配置项优化
**文件**: `config/analysis.yaml`

**新增配置节**:
```yaml
enrich_panel:
  adaptive_threshold:
    low: 20
    medium: 12
    high: 8

beat_validation:
  enabled: true
  min_summary_length: 40
  require_camera_hint: false
  require_reference: false

action_expansion:
  auto_expand: true
  quality_threshold: 0.7
  fallback_to_template: true
```

**类型定义**: `src/lib/config/loader.ts`
- 更新了 `EnrichPanelConfig`、`AIAnalysisConfig` 等类型
- 添加了 `BeatValidationConfig`、`ActionExpansionConfig`、`AdaptiveThresholdConfig` 类型

## 完整工作流程

```
Story Text (rawText)
  ↓
[1] Generate Script (with detailLevel)
  ↓
[2] Validate Beat Quality (过滤低质量 beats)
  ↓
[3] Parse Story (使用验证后的 beats + 分层提示词)
  ↓
[4] Validate Beat-Panel Mapping (验证映射关系)
  ↓
[5] Assess Action Quality → Auto-expand if needed (自动扩展低质量 actions)
  ↓
Final Panels (高质量输出)
```

## 质量控制点

### 1. Beat 层质量控制
- **验证**: summary 长度、reference 完整性、视觉提示
- **过滤**: 低质量 beats 被过滤（70% 阈值策略）
- **日志**: 记录验证结果和失败原因

### 2. Panel 层质量控制
- **评估**: Action 描述质量评分（多维度）
- **扩展**: 自动扩展低质量 actions（质量分数 < 0.7）
- **降级**: AI 扩展失败时使用模板扩展
- **日志**: 记录扩展数量和失败原因

### 3. 映射验证
- **追溯性**: 验证 beats 与 panels 的映射关系
- **完整性**: 检查未使用的 beats 和缺少引用的 scenes
- **警告**: 记录验证问题但不阻止流程

## 配置控制

所有质量控制功能都可通过 `config/analysis.yaml` 配置：

- **启用/禁用**: `beat_validation.enabled`, `action_expansion.auto_expand`
- **阈值调整**: `quality_threshold`, `min_summary_length`
- **降级策略**: `fallback_to_template`
- **自适应阈值**: `adaptive_threshold` (根据 detailLevel 调整)

## 影响分析

### 预期效果

1. **Beat 质量提升**: 
   - 过滤掉不完整或缺少视觉提示的 beats
   - 确保进入 parseStory 的 beats 都有足够信息

2. **Action 描述质量提升**:
   - 自动扩展简短/模糊的 action 描述
   - 增加视觉细节、运动描述、氛围描述
   - 提升后续图像和视频生成的质量

3. **映射关系可追溯**:
   - 验证 beats 与 panels 的对应关系
   - 便于调试和优化

4. **容错性提升**:
   - AI 扩展失败时自动降级
   - 避免因扩展失败导致整个流程中断

### 性能影响

- **额外 API 调用**: Action 自动扩展会增加 API 调用次数（仅对低质量 actions）
- **处理时间**: Beat 验证和映射验证增加少量处理时间（主要是同步操作）
- **配置优化**: 可通过 `adaptive_threshold` 和 `quality_threshold` 调整扩展频率

### 成本影响

- **Beat 验证**: 无额外成本（本地验证）
- **Action 扩展**: 仅对低质量 actions 扩展，成本可控
- **降级策略**: 模板扩展无 API 成本

## 测试建议

1. **单元测试**:
   - `validateBeatQuality()` 的各种边界情况
   - `assessActionQuality()` 的评分逻辑
   - `expandWithTemplate()` 的模板选择

2. **集成测试**:
   - 完整流程：Story → Beat (验证) → Panel (扩展) → Analysis
   - 降级场景：模拟 AI 扩展失败，验证模板降级

3. **质量验证**:
   - 对比改进前后的视频生成质量
   - 测量 action 扩展率和质量提升
   - 验证 beat 过滤对最终输出的影响

## 未来优化方向

1. **智能 Beat 数量调节**: 根据故事复杂度自动选择 detailLevel
2. **Action 扩展结果缓存**: 减少重复 API 调用
3. **质量指标追踪**: 记录各阶段质量分数，用于持续优化
4. **并行处理优化**: 对长故事分段并行生成 beats
5. **场景级质量控制**: 针对关键场景（战斗、高潮）使用更严格的验证标准

## 相关文件

- `src/lib/ai/scriptGenerator.ts` - Beat 生成和质量验证
- `src/lib/ai/storyEngine.ts` - Story 解析、Action 扩展
- `src/lib/story/beatSceneMapping.ts` - Beat-Panel 映射和验证
- `src/lib/taskHandlers/story.ts` - Story parsing 流程集成
- `config/analysis.yaml` - 质量控制配置
- `src/lib/config/loader.ts` - 配置类型定义
