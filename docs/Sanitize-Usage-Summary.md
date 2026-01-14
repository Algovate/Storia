# Sanitize 使用流程总结

## 概述

Sanitize 在系统中被用于多个流程，主要用于在 AI 模型因为内容安全策略拒绝请求时，对输入内容进行清理并重试。

## 使用方式分类

### 1. 直接使用 `sanitizeContent`

这些流程直接调用 `sanitizeContent` 函数：

#### 1.1 图像生成流程
- **文件**: `src/lib/ai/imageGenerator.ts`
- **函数**: `generatePanelImage()`
- **使用位置**:
  - 预先 sanitize（当 `enableLazySanitize = false` 时）
  - 错误重试时的 sanitize（当 `enableLazySanitize = true` 时）
- **配置支持**: ✅ 支持 `sanitizationConfig`（episode/series 级别）

#### 1.2 视频生成流程
- **文件**: `src/lib/story/motionPlanner.ts`
- **函数**: `generateShotSpecFromPanel()`
- **使用位置**:
  - 预先 sanitize 输入字段（当 `enableLazySanitize = false` 时）
  - Motion inference 失败时的 sanitize
  - 最终的 prompt sanitize（`finalPrompt` 和 `finalNegativePrompt`）
- **配置支持**: ✅ 支持 `sanitizationConfig`（episode/series 级别）

#### 1.3 Panel 生成流程
- **文件**: `src/lib/ai/story/panelGeneration.ts`
- **函数**: `generatePanelsForScene()`
- **使用位置**: 错误重试时直接调用 `sanitizeContent(scene.description)`
- **配置支持**: ✅ 支持 `sanitizationConfig` 参数（在 `GeneratePanelsOptions` 中）

#### 1.4 故事扩展流程
- **文件**: `src/lib/ai/storyEngine.ts`
- **函数**: `expandPanelAction()`
- **使用位置**: 错误重试时调用 `sanitizeContent(currentAction)`
- **配置支持**: ✅ 支持 `sanitizationConfig` 参数（在 `context` 参数中）

### 2. 通过 `safeGenerateContent` 间接使用

`safeGenerateContent` 是一个通用的安全生成包装器，在检测到 `PROHIBITED_CONTENT` 或空响应时自动调用 `sanitizeContent`。以下流程通过 `safeGenerateContent` 间接使用 sanitize：

#### 2.1 脚本生成流程
- **文件**: `src/lib/ai/scriptGenerator.ts`
- **函数**: `generateScript()`
- **使用方式**: 调用 `safeGenerateContent()`，在错误时自动 sanitize
- **配置支持**: ✅ 支持 `sanitizationConfig` 参数（在 `options` 参数中）

#### 2.2 角色分析流程
- **文件**: `src/lib/ai/story/characterAnalysis.ts`
- **函数**: `analyzeCharacters()`
- **使用方式**: 调用 `safeGenerateContent()`，在错误时自动 sanitize
- **配置支持**: ✅ 支持 `sanitizationConfig` 参数（在 `AnalyzeCharactersOptions` 中）

#### 2.3 场景分割流程
- **文件**: `src/lib/ai/story/sceneSegmentation.ts`
- **函数**: `splitScenes()`
- **使用方式**: 调用 `safeGenerateContent()`，在错误时自动 sanitize
- **配置支持**: ✅ 支持 `sanitizationConfig` 参数（在 `SplitScenesOptions` 中）

## 配置支持情况

| 流程 | 文件 | 支持 Episode/Series 配置 | 说明 |
|------|------|-------------------------|------|
| 图像生成 | `imageGenerator.ts` | ✅ | 支持 `sanitizationConfig` 参数 |
| 视频生成 | `motionPlanner.ts` | ✅ | 支持 `sanitizationConfig` 参数 |
| Panel 生成 | `panelGeneration.ts` | ✅ | 支持 `sanitizationConfig` 参数（在 `GeneratePanelsOptions` 中） |
| 故事扩展 | `storyEngine.ts` | ✅ | 支持 `sanitizationConfig` 参数（在 `context` 参数中） |
| 脚本生成 | `scriptGenerator.ts` | ✅ | 支持 `sanitizationConfig` 参数（在 `options` 参数中） |
| 角色分析 | `characterAnalysis.ts` | ✅ | 支持 `sanitizationConfig` 参数（在 `AnalyzeCharactersOptions` 中） |
| 场景分割 | `sceneSegmentation.ts` | ✅ | 支持 `sanitizationConfig` 参数（在 `SplitScenesOptions` 中） |

## 配置优先级

对于所有支持 `sanitizationConfig` 的流程：
- **Episode > Series > Global**（全局配置 `config/ai.yaml`）
- 如果未提供 `sanitizationConfig` 参数，使用 **Global** 配置（`config/ai.yaml`）

## 全局配置位置

全局 sanitize 配置位于 `config/ai.yaml`：

```yaml
sanitization:
  min_length: 50
  enabled: false  # 默认关闭以节省 API 成本，可通过 episode/series 配置启用
  whitelist:
    enabled: true
    patterns: [...]
```

## 关闭/激活 Sanitize

### 全局关闭
在 `config/ai.yaml` 中设置：
```yaml
sanitization:
  enabled: false
```

### Episode/Series 级别关闭
通过 API 设置 `sanitizationConfig.enabled = false`：
```typescript
// PATCH /api/episodes/{id}
{
  "sanitizationConfig": {
    "enabled": false
  }
}
```

## 注意事项

1. **所有流程现在都支持 `sanitizationConfig`**：可以通过 episode/series 级别配置进行精细控制
2. **通过 `enabled` 配置完全跳过 sanitize**：如果 `enabled = false`，所有流程都会在调用 sanitize 之前检查并完全跳过，不会产生任何函数调用开销
3. **向后兼容性**：所有 `sanitizationConfig` 参数都是可选的，如果不提供，使用全局配置（`config/ai.yaml`）
4. **`safeGenerateContent` 的优化**：现在支持 `sanitizationConfig` 参数，并在调用 `sanitizeContent` 之前检查 `enabled` 配置，完全跳过调用
