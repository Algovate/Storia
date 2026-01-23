# 音频功能开关重构总结

## 重构目标

将音频功能开关相关的重复代码提取为可复用的组件和工具函数，提高代码可维护性和一致性。

## 新增组件和工具

### 1. `AudioGuard` 组件
**位置**: `src/components/common/AudioGuard.tsx`

用于条件渲染音频相关的内容，当音频禁用时自动隐藏。

```tsx
<AudioGuard>
  <AudioGenerationButton />
</AudioGuard>
```

**优势**:
- 统一的条件渲染逻辑
- 可选的 fallback 内容
- 减少重复的 `{audioEnabled && (...)}` 模式

### 2. `AudioStatusBadge` 组件
**位置**: `src/components/common/AudioStatusBadge.tsx`

统一的音频状态 badge 组件，自动处理音频禁用时的隐藏。

```tsx
<AudioStatusBadge hasAudio={hasAudio} hasSfx={hasSfx} />
```

**特性**:
- 支持两种变体：`default` 和 `compact`
- 自动在音频禁用时隐藏
- 统一的样式和交互

### 3. 音频工具函数
**位置**: `src/lib/audio/utils.ts`

#### `getSmartAdjustScope(audioEnabled, preferredScope)`
根据音频状态返回合适的智能调整范围。

```tsx
const scope = getSmartAdjustScope(audioEnabled, "all"); // "all" 或 "video"
```

#### `getSmartAdjustScopeLabel(scope, audioEnabled)`
获取智能调整范围的显示标签。

#### `getPlanningScopeDescription(scope, audioEnabled)`
获取规划范围的描述文本。

## 重构的组件

### 已重构
1. ✅ `ToolbarActions.tsx` - 使用 `AudioGuard` 和工具函数
2. ✅ `GenerationToolbar.tsx` - 使用 `AudioGuard` 和工具函数
3. ✅ `PanelPreviewCard.tsx` - 使用 `AudioStatusBadge`

### 待重构（可选）
以下组件仍使用直接的条件渲染，可以进一步重构：

- `PanelDetailTabs.tsx` - 标签页过滤逻辑
- `PanelListItem.tsx` - 音频状态指示器
- `PanelCardView.tsx` - 音频状态指示器
- `FloatingMediaToolbar.tsx` - 音频控制按钮
- `UnifiedTimeline.tsx` - BGM 预览按钮
- `VideoAudioTab.tsx` - 音频设置部分
- `SoundTab.tsx` - 音频生成功能
- `PanelEditCard.tsx` - 音频 badge

## 重构收益

1. **代码复用**: 减少了重复的条件渲染逻辑
2. **一致性**: 统一的音频状态显示和行为
3. **可维护性**: 集中管理音频相关的 UI 逻辑
4. **类型安全**: 统一的类型定义和工具函数
5. **可测试性**: 工具函数易于单元测试

## 使用指南

### 条件渲染音频内容
```tsx
// 之前
{audioEnabled && <AudioComponent />}

// 现在
<AudioGuard>
  <AudioComponent />
</AudioGuard>
```

### 显示音频状态
```tsx
// 之前
{audioEnabled && (
  <>
    <Badge>音</Badge>
    <Badge>效</Badge>
  </>
)}

// 现在
<AudioStatusBadge hasAudio={hasAudio} hasSfx={hasSfx} />
```

### 智能调整范围
```tsx
// 之前
onClick={() => onSmartVideoAdjust(audioEnabled ? "all" : "video")}

// 现在
onClick={() => onSmartVideoAdjust(getSmartAdjustScope(audioEnabled, "all"))}
```

## 后续优化建议

1. 考虑将更多组件迁移到使用 `AudioGuard` 和 `AudioStatusBadge`
2. 提取更多通用的音频相关工具函数
3. 创建音频相关的常量文件（如标签文本）
4. 添加单元测试覆盖新组件和工具函数
