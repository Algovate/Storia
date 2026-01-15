# 测试计划：移除 Scene 的 seriesLocationId 字段

## 测试目标

验证移除 Scene 的 `seriesLocationId` 字段后，系统功能正常，数据一致性得到保证。

## 测试范围

### 1. 数据迁移测试

#### 1.1 迁移脚本测试

**测试场景**:
- [ ] 场景有 `seriesLocationId` 但没有 `episodeLocationId`
  - 验证：自动创建 EpisodeLocation 并设置 `seriesLocationId`
  - 验证：Scene 的 `episodeLocationId` 已更新

- [ ] 场景同时有 `seriesLocationId` 和 `episodeLocationId`，且一致
  - 验证：EpisodeLocation 的 `seriesLocationId` 保持不变
  - 验证：Scene 的 `episodeLocationId` 保持不变

- [ ] 场景同时有 `seriesLocationId` 和 `episodeLocationId`，但不一致
  - 验证：EpisodeLocation 的 `seriesLocationId` 更新为 Scene 的 `seriesLocationId`

- [ ] 场景只有 `episodeLocationId`，没有 `seriesLocationId`
  - 验证：数据保持不变

- [ ] 场景既没有 `seriesLocationId` 也没有 `episodeLocationId`
  - 验证：数据保持不变

**验证方法**:
```sql
-- 检查迁移后的数据
SELECT 
  s.id as scene_id,
  s.episodeLocationId,
  el.seriesLocationId,
  sl.id as series_location_id
FROM Scene s
LEFT JOIN EpisodeLocation el ON s.episodeLocationId = el.id
LEFT JOIN SeriesLocation sl ON el.seriesLocationId = sl.id
WHERE s.episodeLocationId IS NOT NULL;
```

### 2. API 功能测试

#### 2.1 场景创建测试

**测试场景**:
- [ ] 创建场景时匹配到 SeriesLocation
  - 验证：创建了 EpisodeLocation 并设置了 `seriesLocationId`
  - 验证：Scene 的 `episodeLocationId` 已设置
  - 验证：Scene 没有 `seriesLocationId` 字段（已移除）

- [ ] 创建场景时没有匹配到 SeriesLocation
  - 验证：创建了 EpisodeLocation（`seriesLocationId` 为 null）
  - 验证：Scene 的 `episodeLocationId` 已设置

**测试文件**: `src/lib/services/storyService.ts`

#### 2.2 批量同步测试

**测试场景**:
- [ ] 剧集无场景时批量同步
  - 验证：为每个 SeriesLocation 创建了 EpisodeLocation
  - 验证：创建了对应的 Scene，设置了 `episodeLocationId`

- [ ] 剧集已有场景时批量同步
  - 验证：通过 `episodeLocation.seriesLocationId` 匹配场景
  - 验证：创建或更新了 EpisodeLocation 并设置了 `seriesLocationId`
  - 验证：更新了 Scene 的 `episodeLocationId`

**测试文件**: `src/lib/taskHandlers/seriesSync.ts`

#### 2.3 Sync-to-Series API 测试

**测试场景**:
- [ ] 场景通过 EpisodeLocation 关联到 SeriesLocation
  - 验证：可以成功推送数据到 SeriesLocation
  - 验证：通过 `scene.episodeLocation.seriesLocationId` 访问 SeriesLocation

- [ ] 场景没有关联到 SeriesLocation
  - 验证：返回错误 "Scene is not linked to a series location via episode location"

**测试文件**: `src/app/api/episodes/[id]/scenes/[sceneId]/sync-to-series/route.ts`

#### 2.4 Sync-from-Series API 测试

**测试场景**:
- [ ] 场景通过 EpisodeLocation 关联到 SeriesLocation
  - 验证：可以成功从 SeriesLocation 拉取数据
  - 验证：通过 `scene.episodeLocation.seriesLocation` 访问 SeriesLocation

- [ ] 场景没有关联到 SeriesLocation
  - 验证：返回错误 "Scene is not linked to a series location via episode location"

**测试文件**: `src/app/api/episodes/[id]/scenes/[sceneId]/sync-from-series/route.ts`

#### 2.5 Promote API 测试

**测试场景**:
- [ ] 从 Scene 提升到 SeriesLocation
  - 验证：创建了 SeriesLocation
  - 验证：创建或更新了 EpisodeLocation，设置了 `seriesLocationId`
  - 验证：更新了 Scene 的 `episodeLocationId`

**测试文件**: `src/app/api/series/[id]/locations/promote/route.ts`

### 3. 前端组件测试

#### 3.1 ContextSummaryCard 测试

**测试场景**:
- [ ] 场景有 EpisodeLocation，且关联到 SeriesLocation
  - 验证：正确显示 SeriesLocation 的名称和图片
  - 验证：source 显示为 "Series Location"

- [ ] 场景有 EpisodeLocation，但没有关联到 SeriesLocation
  - 验证：正确显示 EpisodeLocation 的名称和图片
  - 验证：source 显示为 "Episode Location"

**测试文件**: `src/components/episode/panel-detail/info-tab/ContextSummaryCard.tsx`

### 4. 数据一致性测试

#### 4.1 查询一致性测试

**测试场景**:
- [ ] 查询场景的地点信息
  - 验证：所有查询都通过 `episodeLocation.seriesLocationId` 访问
  - 验证：没有直接访问 `scene.seriesLocationId` 的代码

- [ ] 批量查询性能
  - 验证：通过 `episodeLocationId` 索引查询性能正常

### 5. 回归测试

#### 5.1 现有功能测试

- [ ] 场景创建流程
- [ ] 场景编辑流程
- [ ] 地点资源管理
- [ ] Promote/Push/Pull 操作
- [ ] 批量同步功能

## 测试步骤

### 准备阶段

1. 备份数据库
2. 运行迁移脚本
3. 验证迁移结果

### 执行阶段

1. 运行单元测试
2. 运行集成测试
3. 手动测试关键流程

### 验证阶段

1. 检查数据一致性
2. 验证 API 响应
3. 检查前端显示

## 预期结果

- ✅ 所有现有功能正常工作
- ✅ 数据迁移成功，无数据丢失
- ✅ API 响应正确
- ✅ 前端显示正常
- ✅ 性能无明显下降

## 回滚计划

如果测试失败：
1. 恢复数据库备份
2. 恢复代码变更
3. 分析问题原因
4. 修复后重新测试
