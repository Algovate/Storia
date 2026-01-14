# 剧集和系列级别的 Sanitize 配置

## 实施日期
2025-01-10

## 概述

为剧集（Episode）和系列（Series）添加了独立的 sanitize 配置项，允许在不同级别控制 sanitize 行为。

## 数据库变更

### Prisma Schema

**Episode 模型**:
```prisma
sanitizationConfig String?  // JSON: EpisodeSanitizationConfig - episode-level sanitize settings
```

**Series 模型**:
```prisma
sanitizationConfig String?  // JSON: SeriesSanitizationConfig - series-level sanitize settings
```

**迁移文件**: `prisma/migrations/20260110140610_add_sanitization_config/migration.sql`

## 配置项定义

### EpisodeSanitizationConfig / SeriesSanitizationConfig

```typescript
export interface EpisodeSanitizationConfig {
    /** 是否启用延迟 sanitize（true = 只在错误时 sanitize，false = 预先 sanitize） */
    enableLazySanitize?: boolean;
    /** 覆盖全局最小长度阈值 */
    minLength?: number;
    /** 覆盖全局启用状态 */
    enabled?: boolean;
    /** 覆盖白名单启用状态 */
    whitelistEnabled?: boolean;
}
```

### 配置合并优先级

配置合并顺序：**Episode > Series > Global**

- Episode 级别的配置优先级最高
- 如果 Episode 未设置，使用 Series 级别的配置
- 如果两者都未设置，使用全局配置（`config/ai.yaml`）

### enableLazySanitize 说明

- **true（默认）**: 延迟 sanitize - 只在 API 调用失败时 sanitize，减少不必要的 API 调用
- **false**: 预先 sanitize - 在 API 调用前预先 sanitize 所有输入，可能增加 API 调用但降低失败率

**默认值**: `true`（启用延迟 sanitize）

### enabled 说明

- **true（默认）**: 启用 sanitize - 系统会在需要时调用 sanitize 函数
- **false**: 禁用 sanitize - 完全跳过所有 sanitize 调用，包括：
  - 预先 sanitize（当 `enableLazySanitize = false` 时）
  - 错误重试时的 sanitize（当 `enableLazySanitize = true` 时）
  - 视频生成时的最终 sanitize（`finalPrompt` 和 `finalNegativePrompt`）

**默认值**: `false`（默认关闭 sanitize 以节省 API 成本）

**注意**: 当 `enabled = false` 时，系统会完全跳过所有 sanitize 调用，不会产生任何 sanitize 相关的 API 调用。如果 AI 模型因为内容安全策略拒绝请求，系统将无法通过 sanitize 进行重试。可以通过 episode/series 级别的配置或全局配置来启用 sanitize。

## 实现细节

### 1. 类型定义

**文件**: `src/types/episode.ts`

添加了 `EpisodeSanitizationConfig` 和 `SeriesSanitizationConfig` 接口，并在 `Episode` 和 `Series` 类型中添加了 `sanitizationConfig` 字段。

### 2. 配置读取和合并

**文件**: `src/lib/ai/contentSanitizer.ts`

添加了 `getEffectiveSanitizationConfig()` 函数：
- 合并全局、系列、剧集配置
- 返回有效配置（优先级：Episode > Series > Global）
- 默认 `enableLazySanitize = true`

### 3. Sanitize 逻辑更新

#### `sanitizeContent()`
- 现在接受可选的 `episodeConfig` 和 `seriesConfig` 参数
- 使用合并后的配置来决定是否 sanitize、最小长度阈值等

#### `generatePanelImage()`
**文件**: `src/lib/ai/imageGenerator.ts`

- 添加了 `sanitizationConfig` 参数
- 首先检查 `enabled` 配置：如果 `enabled = false`，完全跳过所有 sanitize 调用
- 如果 `enabled = true`，根据 `enableLazySanitize` 决定是否预先 sanitize：
  - `true`: 使用原始输入，只在错误时 sanitize（延迟 sanitize）
  - `false`: 预先 sanitize 所有输入字段

#### `generateShotSpecFromPanel()`
**文件**: `src/lib/story/motionPlanner.ts`

- 添加了 `sanitizationConfig` 参数
- 首先检查 `enabled` 配置：如果 `enabled = false`，完全跳过所有 sanitize 调用（包括预先 sanitize、错误重试 sanitize 和最终 sanitize）
- 如果 `enabled = true`，根据 `enableLazySanitize` 决定是否预先 sanitize
- 在 `inferMotionWithRetry()` 的错误处理中也会检查 `enabled` 配置
- 最终的 prompt sanitize（发送给视频 API 前）也会检查 `enabled` 配置

### 4. API 更新

#### Episode API
**文件**: `src/app/api/episodes/[id]/route.ts`

- 在 `updateEpisodeSchema` 中添加了 `sanitizationConfig` 字段
- 在 `parseEpisodeConfigFields()` 中解析 `sanitizationConfig`
- 在 PATCH 请求中处理 `sanitizationConfig` 的序列化
- 在 GET 响应中包含解析后的 `sanitizationConfig`

#### Series API
**文件**: `src/app/api/series/[id]/route.ts`

- 在 `updateSeriesSchema` 中添加了 `sanitizationConfig` 字段
- 在 PATCH 请求中处理 `sanitizationConfig` 的序列化
- 在 GET 响应中包含解析后的 `sanitizationConfig`

### 5. Task Handlers 更新

#### Panel Queue
**文件**: `src/lib/taskHandlers/panelQueue.ts`

- 在查询 episode 时包含 `sanitizationConfig`
- 在查询 series 时包含 `sanitizationConfig`
- 解析配置并传递给 `processSinglePanel()`

#### Video Queue
**文件**: `src/lib/taskHandlers/videoQueue.ts`

- 在查询 episode 时包含 `sanitizationConfig` 和 `series.sanitizationConfig`
- 解析配置并传递给 `generateShotSpecFromPanel()`

#### Panel Generation
**文件**: `src/lib/panels/generation.ts`

- `processSinglePanel()` 现在接受 `sanitizationConfig` 参数
- 将配置传递给 `generatePanelImage()`

## 使用示例

### 通过 API 更新剧集配置

#### 示例 1: 完全禁用 sanitize（减少 API 调用）

```typescript
// PATCH /api/episodes/{id}
{
  "sanitizationConfig": {
    "enabled": false  // 完全禁用 sanitize，跳过所有 sanitize 调用
  }
}
```

#### 示例 2: 启用预先 sanitize（提高成功率）

```typescript
// PATCH /api/episodes/{id}
{
  "sanitizationConfig": {
    "enableLazySanitize": false,  // 禁用延迟 sanitize，使用预先 sanitize
    "minLength": 30,              // 覆盖全局最小长度阈值为 30
    "enabled": true,              // 启用 sanitize
    "whitelistEnabled": true      // 启用白名单
  }
}
```

#### 示例 3: 启用延迟 sanitize（默认，减少正常情况下的 API 调用）

```typescript
// PATCH /api/episodes/{id}
{
  "sanitizationConfig": {
    "enableLazySanitize": true,   // 启用延迟 sanitize（默认）
    "enabled": true               // 启用 sanitize
  }
}
```

### 通过 API 更新系列配置

```typescript
// PATCH /api/series/{id}
{
  "sanitizationConfig": {
    "enableLazySanitize": true,   // 启用延迟 sanitize（默认）
    "minLength": 40,              // 覆盖全局最小长度阈值为 40
    "enabled": true,
    "whitelistEnabled": false     // 禁用白名单
  }
}
```

## 配置优先级示例

假设：
- **全局配置**: `minLength: 50, enableLazySanitize: true`
- **系列配置**: `minLength: 40, enableLazySanitize: false`
- **剧集配置**: `minLength: 30`

**有效配置**:
- `minLength: 30`（来自剧集）
- `enableLazySanitize: false`（来自系列，因为剧集未设置）

## 向后兼容性

- 所有新参数都是可选的
- 如果未提供配置，使用全局默认值
- `enableLazySanitize` 默认为 `true`（延迟 sanitize），与当前实现一致
- 现有的 API 调用不需要修改即可继续工作

## 相关文件

### 数据库
- `prisma/schema.prisma` - Schema 定义
- `prisma/migrations/20260110140610_add_sanitization_config/migration.sql` - 迁移文件

### 类型定义
- `src/types/episode.ts` - Episode/Series 类型和配置接口

### 核心逻辑
- `src/lib/ai/contentSanitizer.ts` - Sanitize 核心实现和配置合并
- `src/lib/ai/generationSanitizer.ts` - 生成场景的 sanitize 包装
- `src/lib/ai/imageGenerator.ts` - 图像生成的 sanitize 集成
- `src/lib/story/motionPlanner.ts` - 视频规划的 sanitize 集成

### API
- `src/app/api/episodes/[id]/route.ts` - Episode API
- `src/app/api/series/[id]/route.ts` - Series API
- `src/lib/schemas/episodeSchemas.ts` - Episode schema（需手动添加）
- `src/lib/schemas/seriesSchemas.ts` - Series schema

### Task Handlers
- `src/lib/taskHandlers/panelQueue.ts` - Panel 生成任务处理
- `src/lib/taskHandlers/videoQueue.ts` - Video 生成任务处理
- `src/lib/panels/generation.ts` - Panel 生成逻辑

## 测试建议

1. **单元测试**:
   - 测试配置合并逻辑（Episode > Series > Global）
   - 测试 `enableLazySanitize` 的控制逻辑

2. **集成测试**:
   - 验证剧集配置正确应用到图像生成
   - 验证系列配置正确应用到图像生成
   - 验证配置优先级（Episode > Series > Global）

3. **E2E 测试**:
   - 通过 API 更新剧集/系列配置
   - 生成图像/视频，验证配置生效

## 未来增强

1. **UI 支持**: 在剧集/系列设置页面添加 sanitize 配置界面
2. **配置预设**: 提供常用配置预设（如"高性能"、"高安全性"）
3. **配置继承**: 明确文档配置继承关系
4. **监控指标**: 追踪 sanitize 使用情况，优化配置建议
