# 实施总结：移除 Scene 的 seriesLocationId 字段

## 实施日期
2025-01-15

## 变更概述

成功移除了 Scene 模型的 `seriesLocationId` 字段，统一通过 `episodeLocation.seriesLocationId` 间接引用 SeriesLocation，解决了数据一致性问题。

**注意**: 由于数据会重置，不需要数据迁移脚本。

## 已完成的变更

### 1. 数据库模型

**文件**: `prisma/schema.prisma`

**变更内容**:
- 移除了 Scene 的 `seriesLocationId` 字段
- 移除了 Scene 的 `seriesLocation` 关系
- 移除了 `@@index([seriesLocationId])` 索引

### 2. 核心服务层

#### StoryService (`src/lib/services/storyService.ts`)
- ✅ 移除了设置 `seriesLocationId` 的代码
- ✅ 更新了场景过滤逻辑，改为通过 `episodeLocation.seriesLocationId` 判断

#### SeriesSync (`src/lib/taskHandlers/seriesSync.ts`)
- ✅ 场景1（无场景）：先创建 EpisodeLocation，再创建 Scene
- ✅ 场景2（有场景）：通过 `episodeLocation.seriesLocationId` 匹配
- ✅ 更新了匹配逻辑和链接逻辑

### 3. API 路由

#### Sync-to-Series (`src/app/api/episodes/[id]/scenes/[sceneId]/sync-to-series/route.ts`)
- ✅ 改为通过 `scene.episodeLocation.seriesLocationId` 访问 SeriesLocation
- ✅ 更新了错误消息

#### Sync-from-Series (`src/app/api/episodes/[id]/scenes/[sceneId]/sync-from-series/route.ts`)
- ✅ 改为通过 `scene.episodeLocation.seriesLocation` 访问 SeriesLocation
- ✅ 更新了错误消息

#### Promote (`src/app/api/series/[id]/locations/promote/route.ts`)
- ✅ 改为创建/更新 EpisodeLocation 并设置 `seriesLocationId`
- ✅ 更新 Scene 的 `episodeLocationId`

#### Series Location Usage (`src/app/api/series/[id]/locations/[locationId]/route.ts`)
- ✅ 改为通过 `episodeLocation.seriesLocationId` 查询使用该地点的场景

### 4. 前端组件

#### ContextSummaryCard (`src/components/episode/panel-detail/info-tab/ContextSummaryCard.tsx`)
- ✅ 改为通过 `scene.episodeLocation?.seriesLocation` 访问 SeriesLocation

### 5. 类型定义

**文件**: `src/types/episode.ts`

**变更**:
- ✅ 移除了 `seriesLocationId` 和 `seriesLocation` 字段
- ✅ 更新了 `episodeLocation` 类型，包含 `seriesLocation` 关系

### 6. 清理工作

- ✅ 删除了不再需要的 `src/lib/resources/locationConsistency.ts` 文件
- ✅ 移除了所有 API 路由中的 `seriesLocation: true` include 语句
- ✅ 移除了未使用的导入

### 7. 文档

- ✅ 更新了审查报告 (`docs/review-resources-system.md`)
- ✅ 创建了架构文档 (`docs/architecture-location-resources.md`)
- ✅ 创建了测试计划 (`docs/test-plan-remove-scene-series-location-id.md`)

## 架构变更

### 之前
```
Scene
  ├── seriesLocationId (直接引用)
  └── episodeLocationId (间接引用)
```

### 之后
```
Scene
  └── episodeLocationId (唯一引用)
      └── EpisodeLocation.seriesLocationId (间接引用 SeriesLocation)
```

## 数据访问模式

### 获取场景的系列地点

```typescript
// 之前
const seriesLocation = scene.seriesLocation;

// 之后
const seriesLocation = scene.episodeLocation?.seriesLocation;
```

### 查询场景

```typescript
// 之前
const scenes = await prisma.scene.findMany({
  where: { seriesLocationId: locationId },
});

// 之后
const scenes = await prisma.scene.findMany({
  where: {
    episodeLocation: {
      seriesLocationId: locationId,
    },
  },
});
```

## 优势

1. **数据一致性**: 消除了 Scene 和 EpisodeLocation 引用不一致的风险
2. **架构清晰**: 统一的数据访问路径，所有对 SeriesLocation 的访问都通过 EpisodeLocation
3. **易于维护**: 减少了数据同步的复杂性
4. **查询性能**: 通过索引优化查询性能

## 下一步

1. **测试**: 按照测试计划进行完整测试
2. **监控**: 部署后监控系统运行情况，确保没有回归问题

**注意**: 由于数据会重置，不需要运行迁移脚本。

## 相关文件

- Schema: `prisma/schema.prisma`
- 架构文档: `docs/architecture-location-resources.md`
- 测试计划: `docs/test-plan-remove-scene-series-location-id.md`
