# 分镜制作页面视频模型时长限制审查报告

## 概述

本文档审查了分镜制作页面中对选定视频模型最大时长能力的支持和限制反馈，评估当前的实现质量和用户体验。

## 当前实现状态

### ✅ 已实现的功能

#### 1. 时长限制获取
- **位置**: `src/components/episode/panel-detail/PanelTimelineSection.tsx`
- **实现**: 
  ```typescript
  modelMaxDuration={getMaxDuration(videoModel) !== Infinity ? getMaxDuration(videoModel) : undefined}
  allowedDurations={getDiscreteDurations(videoModel)}
  ```
- **状态**: ✅ 正确获取模型的最大时长和离散时长列表

#### 2. 视觉反馈
- **位置**: `src/components/episode/panel-detail/DurationSlider.tsx`
- **功能**:
  - ✅ **阈值标记**: 显示红色竖线标记模型最大时长限制（第 94-107 行）
  - ✅ **离散时长标记**: 显示小圆点标记支持的离散时长值（第 82-92 行）
  - ✅ **超出限制警告**: 当时长超过模型上限时显示警告提示（第 113-125 行）
    - `generationEngine = native` 下：红色警告 "超过模型上限 Xs (无法生成)"
    - `generationEngine = stitched` 下：黄色警告 "超过模型上限 Xs (将分段生成)"

#### 3. 时长自动调整
- **位置**: `src/components/episode/panel-detail/DurationSlider.tsx`
- **实现**: 
  ```typescript
  if (generationEngine === "native" && allowedDurations) {
      val = snapToAllowed(val);
  }
  ```
- **状态**: ✅ 在 `generationEngine = native` 下自动调整到最接近的支持值

#### 4. 后端时长处理
- **位置**: `src/lib/video/contextBuilder.ts` (第 244-248 行)
- **实现**: 
  ```typescript
  const durationForSegments = targetDuration > maxDuration
      ? targetDuration
      : snapDuration(selectedModel, targetDuration);
  ```
- **位置**: `src/lib/taskHandlers/videoQueue.ts` (第 400 行)
- **状态**: ✅ 使用 `snapDuration` 函数调整时长到模型支持的值

## 发现的问题

### ⚠️ 问题 1: `generationEngine = stitched` 下不强制调整离散时长

**位置**: `src/components/episode/panel-detail/DurationSlider.tsx` (第 39-51 行)

**问题**:
- 当 `generationEngine` 为 `"stitched"` 时，即使用户输入了不支持的值（如 7.5 秒），也不会自动调整
- 虽然后端会使用 `snapDuration` 调整，但前端显示的时长和实际生成的时长可能不一致
- 用户可能困惑为什么设置的时长和实际生成的时长不同

**影响**:
- 用户体验：用户可能设置了 7.5 秒，但实际生成了 8 秒，感到困惑
- 数据一致性：前端显示的时长可能与实际生成的时长不一致

**建议修复**:
```typescript
// 即使 generationEngine = stitched，也应该在用户停止输入后调整为最接近的支持值
// 或者在 onChange 时提供实时反馈，但不阻止用户输入中间值
```

### ⚠️ 问题 2: 模型选择器不显示时长限制信息

**位置**: `src/components/episode/toolbar/ModelSelectors.tsx`

**问题**:
- 模型选择器只显示模型名称和 badge，没有显示时长限制信息
- 用户在选择模型时无法知道该模型支持的时长范围或离散值

**当前实现**:
```typescript
<button>
    <span>{model.label}</span>
    {model.badge && <span>{model.badge}</span>}
</button>
```

**建议改进**:
- 在选择器中显示每个模型的最大时长
- 对于离散时长模型，显示支持的时长选项（如 "4/8/12s"）
- 在 tooltip 中显示详细的时长限制信息

### ⚠️ 问题 3: 离散时长标记不够明显

**位置**: `src/components/episode/panel-detail/DurationSlider.tsx` (第 82-92 行)

**问题**:
- 离散时长标记只是小圆点（`w-1 h-1`），可能不够明显
- 没有文本标签显示具体的支持值
- 用户可能不清楚这些点代表什么

**当前实现**:
```typescript
<div className="absolute ... w-1 h-1 rounded-full bg-primary/30 pointer-events-none z-0" />
```

**建议改进**:
- 增加标记的大小或使用不同的样式
- 在 slider 下方或上方显示支持的值标签
- 或者使用 tooltip 在 hover 时显示支持的值

### ⚠️ 问题 4: 缺少实时反馈

**位置**: `src/components/episode/panel-detail/DurationSlider.tsx`

**问题**:
- 当用户拖动滑块到不支持的值时，没有实时显示"将调整为 X 秒"的提示
- 只有在 `generationEngine = native` 下才会自动调整，但调整过程对用户不透明

**建议改进**:
- 添加实时预览：显示"将调整为 X 秒"的提示
- 对于离散时长模型，显示最接近的支持值

### ⚠️ 问题 5: 超出限制时的处理不够清晰

**位置**: `src/components/episode/panel-detail/DurationSlider.tsx` (第 113-125 行)

**问题**:
- 超出限制的警告文本较小（`text-[10px]`），可能不够醒目
- 没有提供"自动调整到最大支持值"的操作按钮
- 用户需要手动调整滑块

**建议改进**:
- 增加警告的视觉突出度
- 添加"调整为最大值"按钮
- 在超出限制时，滑块应自动限制在最大值

## 用户体验改进建议

### 1. 模型选择器增强
```typescript
// 在选择器中显示时长限制
<button>
    <div>
        <span>{model.label}</span>
        <span className="text-xs text-muted-foreground">
            {model.maxDuration}s 最大
            {model.supportedDurations && ` (${model.supportedDurations.join('/')}s)`}
        </span>
    </div>
</button>
```

### 2. 时长滑块增强
- 在 slider 下方显示支持的值列表（对于离散时长模型）
- 添加实时预览："当前值: 7.5s → 将调整为 8s"
- 增加"调整为最大值"按钮
- 超出限制时自动将滑块限制在最大值

### 3. 信息提示
- 添加 tooltip 解释离散时长限制
- 在模型选择时显示时长限制的简要说明
- 在时长设置区域显示当前模型的支持信息

### 4. 一致性改进
- 确保前端和后端的时长调整逻辑一致
- 在 `generationEngine = stitched` 下也提供调整建议（但不强制）

## 测试建议

### 1. 离散时长模型测试
- 测试 `yunwu-sora-2-openai` (支持 [4, 8, 12])
  - 设置 7.5 秒，验证是否自动调整为 8 秒
  - 设置 11 秒，验证是否自动调整为 12 秒
  - 设置 3.5 秒，验证是否自动调整为 4 秒

### 2. 连续时长模型测试
- 测试 `seedance-1-5-pro` (支持 4-12 秒)
  - 设置 15 秒，验证是否显示警告并限制在 12 秒
  - 设置 5.5 秒，验证是否正常接受

### 3. UI 反馈测试
- 验证超出限制时的警告是否清晰
- 验证离散时长标记是否可见
- 验证阈值标记是否准确显示

### 4. 后端一致性测试
- 验证前端设置的时长是否与后端实际使用的时长一致
- 验证 `snapDuration` 是否正确工作

## 优先级建议

### 高优先级
1. **修复 `generationEngine = stitched` 下的时长调整** - 影响用户体验和数据一致性
2. **增强模型选择器的信息显示** - 帮助用户做出正确选择

### 中优先级
3. **改进离散时长标记的可见性** - 提升用户体验
4. **添加实时反馈** - 让用户了解调整过程

### 低优先级
5. **优化超出限制时的处理** - 当前已有基本功能，可以优化

## 总结

### 优点
- ✅ 基本的时长限制功能已实现
- ✅ 视觉反馈（标记、警告）已实现
- ✅ 后端时长调整逻辑正确
- ✅ `generationEngine = native` 下的自动调整工作正常

### 需要改进
- ⚠️ `generationEngine = stitched` 下的时长调整不够完善
- ⚠️ 模型选择器缺少时长限制信息
- ⚠️ 离散时长标记不够明显
- ⚠️ 缺少实时反馈和调整建议
- ⚠️ 超出限制时的处理可以更友好

### 总体评估
当前实现已经具备了基本的时长限制功能，但在用户体验和信息反馈方面还有改进空间。特别是对于离散时长模型，用户可能不清楚支持的选项，需要更清晰的引导和反馈。