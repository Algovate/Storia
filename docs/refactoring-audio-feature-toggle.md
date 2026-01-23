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
1. ✅ `ToolbarActions.tsx` - 使用 `AudioGuard` 和工具函数（下拉菜单部分使用直接条件渲染以避免破坏菜单结构）
2. ✅ `GenerationToolbar.tsx` - 使用 `AudioGuard` 和工具函数
3. ✅ `PanelPreviewCard.tsx` - 使用 `AudioStatusBadge`
4. ✅ `PanelListItem.tsx` - 使用 `AudioGuard` 包裹音频状态指示器
5. ✅ `PanelCardView.tsx` - 使用 `AudioStatusBadge` (compact 变体)
6. ✅ `FloatingMediaToolbar.tsx` - 使用 `AudioGuard` 包裹音频控制按钮
7. ✅ `UnifiedTimeline.tsx` - 使用 `AudioGuard` 包裹 BGM 预览按钮
8. ✅ `VideoAudioTab.tsx` - 使用 `AudioGuard` 包裹音频设置部分
9. ✅ `PanelEditCard.tsx` - 使用 `AudioGuard` 包裹音频 badge
10. ✅ `SoundTab.tsx` - 使用 `AudioGuard` 包裹音频生成功能，并提供 fallback 消息

### 特殊情况说明
以下组件的 `audioEnabled` 使用是合理的，不需要重构：

- `PanelDetailTabs.tsx` - 在 `useEffect` 中使用 `audioEnabled` 进行标签页切换逻辑，属于业务逻辑而非渲染逻辑
- `ToolbarActions.tsx` - 下拉菜单中的条件渲染使用直接 `audioEnabled &&` 以避免 `AudioGuard` 破坏下拉菜单的 DOM 结构（已修复 Bug 3）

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
