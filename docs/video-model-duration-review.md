# 视频模型最大生成时长限制审查报告

## 概述

本文档审查了所有视频模型的最大生成时长限制，确保配置、代码和 UI 的一致性。

## 配置来源

所有模型配置定义在 `config/models.yaml` 中，通过 `src/lib/modelCapabilities/loader.ts` 加载。

## 模型时长限制汇总

### 1. Wan 2.6 I2V (阿里云通义万相)
- **模型 ID**: `wan2.6-i2v`
- **最小时长**: 5 秒
- **最大时长**: 5 秒
- **支持时长**: 固定 5 秒 `[5]`
- **类型**: 离散时长（仅支持固定值）
- **特点**: 固定时长，不支持自定义

### 2. Seedance 1.5 Pro (火山引擎)
- **模型 ID**: `seedance-1-5-pro`
- **别名**: `volcengine-seedance`, `volcengine-seedance-1-5-pro`
- **最小时长**: 4 秒
- **最大时长**: 12 秒
- **支持时长**: 连续值 (null) - 4-12 秒之间任意值
- **类型**: 连续时长
- **特点**: 支持起始帧和结束帧控制，支持音频生成

### 3. Seedance 1.0 Pro (火山引擎)
- **模型 ID**: `seedance-1-0-pro`
- **最小时长**: 4 秒
- **最大时长**: 10 秒
- **支持时长**: 连续值 (null) - 4-10 秒之间任意值
- **类型**: 连续时长
- **特点**: 支持起始帧和结束帧控制

### 4. Seedance Pro Fast (火山引擎)
- **模型 ID**: `seedance-pro-fast`
- **别名**: `volcengine-seedance-pro-fast`
- **最小时长**: 4 秒
- **最大时长**: 6 秒
- **支持时长**: 连续值 (null) - 4-6 秒之间任意值
- **类型**: 连续时长
- **特点**: 快速生成，不支持结束帧

### 5. Sora 2 (OpenAI)
- **模型 ID**: `sora-2`
- **别名**: `sora2`
- **最小时长**: 4 秒
- **最大时长**: 12 秒
- **支持时长**: 离散值 `[4, 8, 12]`
- **类型**: 离散时长（仅支持特定值）
- **特点**: 支持起始帧控制，固定 3 种时长选择

### 6. GPTProto Sora 2
- **模型 ID**: `gptproto-sora-2`
- **别名**: `gptproto-sora2`, `gptproto-sora2-v3`
- **最小时长**: 4 秒
- **最大时长**: 15 秒
- **支持时长**: 离散值 `[4, 8, 12, 15]`
- **类型**: 离散时长（仅支持特定值）
- **特点**: 支持起始帧控制

### 7. GPTProto Sora 2 Pro
- **模型 ID**: `gptproto-sora-2-pro`
- **别名**: `gptproto-sora2-pro`
- **最小时长**: 4 秒
- **最大时长**: 25 秒
- **支持时长**: 离散值 `[4, 8, 12, 15, 20, 25]`
- **类型**: 离散时长（仅支持特定值）
- **特点**: 支持起始帧控制，最高质量

### 8. GPTProto Sora 2 Reverse
- **模型 ID**: `gptproto-sora-2-reverse`
- **别名**: `gptproto-sora2-reverse`
- **最小时长**: 10 秒
- **最大时长**: 15 秒
- **支持时长**: 离散值 `[10, 15]`
- **类型**: 离散时长（仅支持特定值）
- **特点**: 支持起始帧和角色参考，适合长视频

### 9. GPTProto Sora 2 Pro Reverse
- **模型 ID**: `gptproto-sora-2-pro-reverse`
- **别名**: `gptproto-sora2-pro-reverse`
- **最小时长**: 10 秒
- **最大时长**: 25 秒
- **支持时长**: 离散值 `[10, 15, 25]`
- **类型**: 离散时长（仅支持特定值）
- **特点**: 支持起始帧和角色参考，最长 25 秒

### 10. Local FFmpeg (本地处理)
- **模型 ID**: `local-ffmpeg`
- **最小时长**: 1 秒
- **最大时长**: 60 秒
- **支持时长**: 连续值 (null) - 1-60 秒之间任意值
- **类型**: 连续时长
- **特点**: 本地处理工具，支持最长时长

### 11. Yunwu Sora 2
- **模型 ID**: `yunwu-sora-2`
- **最小时长**: 4 秒
- **最大时长**: 12 秒
- **支持时长**: 离散值 `[4, 8, 12]`
- **类型**: 离散时长（仅支持特定值）
- **特点**: 支持起始帧控制

### 12. Yunwu Sora 2 OpenAI
- **模型 ID**: `yunwu-sora-2-openai`
- **最小时长**: 4 秒
- **最大时长**: 12 秒
- **支持时长**: 离散值 `[4, 8, 12]`
- **类型**: 离散时长（仅支持特定值）
- **特点**: OpenAI 兼容接口

## 发现的问题

### 1. 硬编码映射不完整 ⚠️

**位置**: `src/lib/video/modelCapabilities.ts`

**问题**:
- `MODEL_MAX_DURATIONS` 缺少 `wan2.6-i2v` 和 `seedance-1-0-pro`
- `MODEL_DISCRETE_DURATIONS` 只包含 `yunwu-sora-2-openai`，缺少其他支持离散时长的模型

**已修复**: ✅
- 更新了所有模型的 `max_duration` 映射
- 更新了所有模型的 `supported_durations` 映射，包括别名支持

### 2. 离散时长模型处理 ⚠️

**问题**:
- UI 中设置了 7.5 秒，但 `yunwu-sora-2-openai` 只支持 `[4, 8, 12]`
- `DurationSlider` 组件有 `allowedDurations` 属性，但需要确保在所有情况下都正确传递
- 在 `generationEngine = native` 下会自动调整为最接近的支持值，但需要验证

**状态**: 
- ✅ `DurationSlider` 已实现自动调整（`snapToAllowed`）
- ✅ `snapDuration` 函数在 `src/lib/modelCapabilities/index.ts` 中正确处理离散时长
- ⚠️ 需要确保在视频生成时也使用 `snapDuration` 进行时长调整

### 3. 模型别名不一致 ⚠️

**问题**:
- `config/models.yaml` 中定义了别名映射（如 `volcengine-seedance: seedance-1-5-pro`）
- 但 `src/lib/video/modelCapabilities.ts` 中的硬编码映射需要同时支持原名和别名

**已修复**: ✅
- 更新了映射以包含所有别名

### 4. 客户端 vs 服务器端 ⚠️

**问题**:
- `src/lib/video/modelCapabilities.ts` 是 client-safe 模块，不能导入 server-only 的 `getVideoModelCapabilities`
- 但目前使用硬编码映射，可能导致与 `models.yaml` 不同步

**建议**:
- ✅ 已更新硬编码映射以确保同步
- 💡 未来考虑：通过 API 端点 (`/api/models?capabilities=true`) 获取模型能力，或使用静态导出

## 离散时长模型列表

以下模型**仅支持特定的离散时长值**：

1. **wan2.6-i2v**: `[5]`
2. **sora-2**: `[4, 8, 12]`
3. **gptproto-sora-2**: `[4, 8, 12, 15]`
4. **gptproto-sora-2-pro**: `[4, 8, 12, 15, 20, 25]`
5. **gptproto-sora-2-reverse**: `[10, 15]`
6. **gptproto-sora-2-pro-reverse**: `[10, 15, 25]`
7. **yunwu-sora-2**: `[4, 8, 12]`
8. **yunwu-sora-2-openai**: `[4, 8, 12]`

**重要**: 当用户设置非支持值时（如 7.5 秒），系统应自动调整为最接近的支持值（如 8 秒）。

## 连续时长模型列表

以下模型支持**连续时长值**（在 min-max 范围内任意值）：

1. **seedance-1-5-pro**: 4-12 秒
2. **seedance-1-0-pro**: 4-10 秒
3. **seedance-pro-fast**: 4-6 秒
4. **local-ffmpeg**: 1-60 秒

## 验证要点

### UI 验证
- ✅ `DurationSlider` 组件已支持 `allowedDurations` 属性
- ✅ 在 `generationEngine = native` 下自动调整到最接近的支持值
- ✅ 显示允许时长的标记点
- ⚠️ 需要验证：当用户输入 7.5 秒时，是否自动调整为 8 秒

### 后端验证
- ✅ `snapDuration` 函数正确处理离散时长
- ⚠️ 需要验证：视频生成时是否使用 `snapDuration` 调整时长

### 配置验证
- ✅ `models.yaml` 中的配置是准确的
- ✅ `getVideoModelCapabilities` 正确加载配置
- ✅ 硬编码映射已更新以匹配配置

## 建议改进

1. **统一时长调整逻辑**
   - 确保所有地方（UI、后端生成）都使用 `snapDuration` 函数
   - 验证视频生成时是否自动调整离散时长的值

2. **改进客户端模型能力访问**
   - 考虑通过 API (`/api/models?capabilities=true`) 获取模型能力
   - 或在构建时生成静态的能力映射文件

3. **增强 UI 反馈**
   - 当用户输入不支持的值时，显示更清晰的提示
   - 显示"将自动调整为 X 秒"的提示

4. **文档更新**
   - 在模型选择器中显示每个模型支持的时长范围
   - 对于离散时长模型，明确显示支持的时长选项