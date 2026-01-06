# 多集长故事视频生产 PRD（细化版）

> 目标：在现有系列/剧集架构基础上，建立“长故事分集规划 → 批量生产 → 连贯性治理 → 发布/合集”的可执行闭环。

---

## 1. 背景与现状

### 1.1 背景
当前应用已支持系列与剧集（Project）组织、故事解析、分镜生成与视频合成。但对“长故事、多集视频生产”的支持仍是手动方式：用户需自行拆分故事、逐集创建剧集、逐集生成。

### 1.2 现状能力
- 系列基础：Series/Project 关系、系列资产继承、剧集编号
- 规划模块：Series Outline + Episode Briefs（已有 UI/接口，但流程未闭环）
- 一致性能力：Plot Threads / Timeline / Used Elements 及 Consistency 检查
- 生产模块：单剧集故事解析、分镜生成、视频生成

### 1.3 关键缺口
- 缺少长故事自动分集能力
- 缺少“EpisodeBrief → Project”联动与批量创建
- 缺少多集批量生产与任务编排
- 连续性治理未深度嵌入生产链路

---

## 2. 目标与非目标

### 2.1 目标
1) 支持长故事自动切分为多集，生成可编辑的 Episode Briefs。
2) 支持从 Episode Briefs 批量创建剧集并绑定剧集编号。
3) 提供多集批量生产控制台（故事解析/分镜/视频生成）。
4) 将一致性检测“前置化 + 流程化”。
5) 支持多集合集导出（统一片头/片尾/BGM）。

### 2.2 非目标
- 不引入 Season 实体层级（保持“Series + Episode/Project”两层架构）。
- 不更换现有视频生成引擎，仅扩展生产流程与编排。

---

## 3. 用户画像与场景

### 3.1 用户画像
- 编剧/导演：需要高效率完成多集结构设计与生产。
- 制作运营：关注批量生产进度、质量与一致性。
- 独立创作者：希望一键从长故事生成多集视频。

### 3.2 核心场景
- 输入长故事全文或总纲 → 自动拆分 → 生成 Episode Briefs。
- 确认分集后 → 批量生成剧集 → 一键批量生产视频。
- 多集连贯性冲突报告 → 定位并修复。

---

## 4. 用户故事（User Stories）

1) 作为编剧，我希望自动切分长故事并生成分集摘要，以减少拆分成本。
2) 作为制片，我希望批量生成多集剧集并统一继承系列风格。
3) 作为运营，我希望看到多集生产队列与失败重试机制。
4) 作为创作者，我希望系统提示连贯性问题并给出修复建议。
5) 作为发布者，我希望将多集视频导出为合集。

---

## 5. 信息架构与导航

### 5.1 新增入口
- 系列详情页新增：
  - 分集生成器（Outline → EpisodeBriefs）
  - 批量生产控制台
  - 一致性报告中心
  - 合集导出管理

### 5.2 主要页面结构
1) 系列规划页（Outline + Episode Briefs）
2) 批量生产页（队列 + 进度 + 重试）
3) 连续性报告页
4) 合集导出页

---

## 6. 功能需求（核心）

### 6.1 长故事分集生成（Auto Split）
**输入：**
- 原始长故事全文 / 总纲
- 目标集数或目标单集时长（可选）
- 拆分策略（剧情节点优先 / 均分 / 混合）

**输出：**
- EpisodeBriefs 列表：episodeNumber、synopsis、goal、hook、cliffhanger、focusCharacters

**规则与策略：**
- Hook/Cliffhanger 需包含“问题/悬念/转折”提示。
- 避免同类剧情设备连续重复（结合 UsedElements/PlotThread）。

**可编辑能力：**
- 调整分集边界
- 修改每集摘要

---

### 6.2 Episode Brief → Project 批量创建
**目标：**从 Episode Briefs 批量创建剧集剧集，并建立绑定关系。

**规则：**
- project.episodeNumber = brief.episodeNumber
- project.seriesId = seriesId
- brief.projectId 绑定生成的 projectId
- 继承系列基线配置（现有机制）

**状态：**
- brief.status：draft → approved → generated

---

### 6.3 多集批量生产控制台
**功能：**
- 选择集数范围（如 1-3 集）
- 批量触发任务：故事解析 → 分镜 → 视频生成
- 进度视图：
  - 每集状态（待处理/进行中/成功/失败）
  - 失败重试/跳过

**规则：**
- 对每集可单独暂停/重试
- 失败不影响其他剧集执行

---

### 6.4 连贯性治理
**内容：**
- 时间线冲突
- 角色状态冲突
- 伏笔/剧情线遗漏
- 重复剧情元素

**输出：**
- 报告：按“警告/阻断/建议”分级
- 定位：精确到 EpisodeBrief 或 Scene

---

### 6.5 合集导出
**功能：**
- 多集视频拼接（统一片头/片尾/BGM）
- 输出合集文件

**规则：**
- 合集顺序按 episodeNumber
- 对齐音量/字幕规范

---

## 7. 数据模型变化

### 7.1 EpisodeBrief 增强
- 新增字段：
  - splitSource（分集来源）
  - splitMethod（算法/规则）
  - splitConfidence（自动分集置信度）

### 7.2 Project 增强
- seriesId/episodeNumber 已存在，可补充：
  - episodeTitle（默认映射 brief.title）

---

## 8. API 设计（增量）

### 8.1 分集生成
- `POST /api/series/{id}/episodes/auto-split`
  - body: { rawText, targetLength?, targetDuration?, splitStrategy? }
  - return: EpisodeBrief[]

### 8.2 批量剧集创建
- `POST /api/series/{id}/episodes/batch-create`
  - body: { briefIds: string[] }
  - return: { createdProjects, failed } 

### 8.3 批量生产
- `POST /api/series/{id}/episodes/batch-generate`
  - body: { projectIds: string[], steps: ["parse", "panels", "video"] }
  - return: { taskIds }

### 8.4 连贯性报告
- `GET /api/series/{id}/consistency-report`

---

## 9. 交互流程（核心）

1) 用户进入系列规划页 → 输入长故事/大纲
2) 系统生成分集 → 用户调整确认
3) 一键创建剧集剧集 → EpisodeBrief 绑定 Project
4) 选择集数范围 → 批量执行故事解析/分镜/视频
5) 系统输出连贯性报告 → 用户修复/重试
6) 一键导出合集

---

## 10. 成功指标（KPI）

- 自动分集可用率 ≥ 90%
- 批量剧集生成成功率 ≥ 95%
- 多集视频生成成功率 ≥ 90%
- 用户平均制作时间降低 ≥ 40%
- 连贯性冲突率下降 ≥ 60%

---

## 11. 依赖与风险

### 11.1 依赖
- 现有故事解析与视频生成链路
- 系列基线配置机制

### 11.2 风险
- 自动分集质量波动
- 批量任务失败影响体验

**应对：**
- 提供分集人工调整能力
- 任务失败隔离与可重试机制

---

## 12. 版本规划

- **M1**：分集生成 + 批量创建剧集
- **M2**：批量生产控制台 + 基础进度
- **M3**：连贯性报告中心
- **M4**：合集导出

---

## 13. 验收标准

- 可从长故事生成不少于 3 集的 Episode Briefs
- 可一键批量生成对应剧集并绑定
- 可批量启动生产并追踪进度
- 连贯性报告可返回并展示关键冲突
- 合集导出可按顺序拼接成功

