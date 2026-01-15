# 地点资源架构设计

## 概述

地点资源系统采用两级架构，确保数据一致性和可维护性。

## 架构设计

### 数据模型

```
Series
  └── SeriesLocation (系列地点模板)
       └── EpisodeLocation (剧集地点实例)
            └── Scene (场景，通过 episodeLocationId 间接引用)
```

### 关键设计决策

#### Scene 只能通过 EpisodeLocation 间接引用 SeriesLocation

**设计原则**:
- Scene 不直接引用 SeriesLocation
- 所有对 SeriesLocation 的访问都通过 `scene.episodeLocation.seriesLocationId`
- 这确保了数据一致性，避免了 Scene 和 EpisodeLocation 引用不一致的问题

**数据模型**:
```prisma
model Scene {
  episodeLocationId String?
  episodeLocation   EpisodeLocation? @relation(...)
  // 不再有 seriesLocationId 字段
}

model EpisodeLocation {
  seriesLocationId String?
  seriesLocation   SeriesLocation? @relation(...)
}
```

## 数据访问模式

### 获取场景的地点信息

```typescript
// 方式 1: 通过 EpisodeLocation
const scene = await prisma.scene.findUnique({
  where: { id: sceneId },
  include: {
    episodeLocation: {
      include: {
        seriesLocation: true,
      },
    },
  },
});

// 访问系列地点
const seriesLocation = scene.episodeLocation?.seriesLocation;

// 方式 2: 直接查询 EpisodeLocation
const episodeLocation = await prisma.episodeLocation.findUnique({
  where: { id: scene.episodeLocationId },
  include: {
    seriesLocation: true,
  },
});
```

### 创建场景时的地点关联

```typescript
// 1. 创建或查找 EpisodeLocation
let episodeLocation = await prisma.episodeLocation.findFirst({
  where: {
    episodeId,
    seriesLocationId: seriesLocation?.id, // 如果匹配到 SeriesLocation
  },
});

if (!episodeLocation) {
  episodeLocation = await prisma.episodeLocation.create({
    data: {
      episodeId,
      name: locationName,
      seriesLocationId: seriesLocation?.id, // 关联到 SeriesLocation
      // ...
    },
  });
}

// 2. 创建 Scene，只设置 episodeLocationId
const scene = await prisma.scene.create({
  data: {
    episodeLocationId: episodeLocation.id,
    // 不再设置 seriesLocationId
  },
});
```

## Promote/Push/Pull 机制

### Promote（提升）

将剧集级资源提升为系列级模板。

**从 Scene 提升到 SeriesLocation**:
1. 创建 SeriesLocation
2. 创建或更新 EpisodeLocation，设置 `seriesLocationId`
3. 更新 Scene，设置 `episodeLocationId`

### Push（推送）

将剧集场景的数据推送到已关联的系列地点。

**流程**:
1. 通过 `scene.episodeLocation.seriesLocationId` 获取 SeriesLocation
2. 更新 SeriesLocation 的字段
3. 记录同步跟踪

### Pull（拉取）

从系列地点拉取数据到剧集场景。

**流程**:
1. 通过 `scene.episodeLocation.seriesLocation` 获取 SeriesLocation
2. 更新 Scene 的字段
3. 同步图片到 SceneReferenceImage
4. 记录同步跟踪

## 批量同步

当剧集链接到系列时，批量同步系列地点到剧集。

**流程**:
1. 对于每个 SeriesLocation：
   - 创建或查找对应的 EpisodeLocation
   - 设置 `episodeLocation.seriesLocationId = seriesLocation.id`
2. 对于每个 Scene：
   - 匹配到对应的 EpisodeLocation（通过名称或 setting）
   - 设置 `scene.episodeLocationId = episodeLocation.id`

## 优势

1. **数据一致性**: 消除了 Scene 和 EpisodeLocation 引用不一致的风险
2. **架构清晰**: 统一的数据访问路径
3. **易于维护**: 减少了数据同步的复杂性
4. **查询性能**: 通过索引优化查询性能

## 迁移历史

- **2025-01-15**: 移除了 Scene 的 `seriesLocationId` 字段
- 所有 Scene 对 SeriesLocation 的访问都通过 `episodeLocation.seriesLocationId`
- 所有相关代码已更新
