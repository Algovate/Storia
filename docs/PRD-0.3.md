# 一致性漫画生成平台 PRD（产品经理 / 技术经理使用）

> 本 PRD 面向 **产品经理（PM）与技术经理（Tech Lead / 架构师）**，用于 **立项评审、技术评审、开发交付**。
> 文档强调：**能力边界清晰、工程可落地、风险可控**。

---

## 1. 文档信息

| 剧集     | 内容                            |
| -------- | ------------------------------- |
| 产品名称 | ComicFlow AI（暂定）            |
| 文档版本 | v0.3                            |
| 产品阶段 | MVP（可商业验证）               |
| 目标用户 | 内容创作者 / 漫画作者 / IP 平台 |
| 核心模型 | Nano Banana（Gemini Image）     |
| 使用对象 | 产品经理 / 技术经理             |
| 更新时间 | 2025-XX-XX                      |

---

## 2. 产品背景与问题定义

### 2.1 行业现状

当前 AI 图像生成产品主要解决：

- 单张插画生成
- 美术辅助

但在 **连续漫画 / 叙事型图像生成** 场景中存在明显断层：

- ❌ 角色在不同画面中外观不一致
- ❌ 动作、情绪、场景无法连贯
- ❌ Prompt 强依赖，普通用户不可用
- ❌ 无法规模化用于 IP 内容生产

### 2.2 核心问题

> **如何将“会画图的 AI”升级为“会讲故事的漫画生成系统”？**

本产品的核心问题不是画质，而是：

- 一致性
- 可控性
- 可规模化

---

## 3. 产品目标（Goals）

### 3.1 核心目标

> 用户输入故事，即可生成 **角色稳定、叙事连贯、可发布** 的连续漫画。

### 3.2 MVP 成功标准

| 指标                | 目标      |
| ------------------- | --------- |
| 支持漫画长度        | 10–20 格 |
| 单剧集完成率        | ≥ 70%    |
| 角色崩坏率          | ≤ 5%     |
| 用户是否需要 Prompt | 否        |
| 单剧集生成时长      | ≤ 5 分钟 |

---

## 4. 用户画像与使用场景

### 4.1 用户画像

#### A. 内容创作者（C 端）

- 有故事 / 剧情
- 不会画画
- 需要“能发”的结果

#### B. 半专业漫画作者

- 有分镜能力
- 希望 AI 提效
- 对角色一致性敏感

#### C. 平台客户（B 端）

- 小说平台 / IP 公司
- 教育内容平台

---

## 5. 产品范围定义（Scope）

### 5.1 V1 明确支持

| 维度     | 说明                |
| -------- | ------------------- |
| 角色数量 | 单主角              |
| 剧情结构 | 线性                |
| 漫画长度 | 10–20 格           |
| 画风     | 偏漫画 / 插画       |
| 输出     | PNG / PDF / Webtoon |

### 5.2 V1 明确不支持（重要）

- 多角色复杂交互
- 战斗 / 群像场景
- 超写实真人脸
- 用户自训练模型

> **目的：保证 MVP 可交付，而不是追求全能。**

---

## 6. 用户流程（User Flow）

```
创建剧集
 → 输入故事
 → 自动分镜
 → 角色确认
 → 生成角色母图（人工确认）
 → 自动生成漫画
 → 一致性校验 & 重试
 → 排版
 → 导出
```

---

## 7. 功能模块详细设计

---

## 7.1 剧集管理模块（Project Management）

### 功能说明

- 管理漫画剧集生命周期

### 功能点

- 新建 / 删除剧集
- 剧集状态展示
- 生成历史记录

### 剧集状态定义

| 状态        | 说明         |
| ----------- | ------------ |
| INIT        | 新建剧集     |
| STORY_READY | 分镜完成     |
| REF_READY   | 角色母图完成 |
| GENERATING  | 正在生成     |
| VERIFYING   | 一致性检测   |
| DONE        | 剧集完成     |

---

## 7.2 故事解析模块（Story Engine）

### 输入

- 自然语言故事文本

### 输出

- Scene JSON
- Panel JSON

### 系统行为

- 调用 LLM
- 自动拆解：场景 / 分镜 / 情绪 / 镜头

---

## 7.3 分镜编辑器（Storyboard Editor）

### 功能

- 可视化分镜列表
- 支持用户微调

### 可编辑项

- 镜头类型
- 动作描述
- 情绪
- 台词（可选）

### 产品原则

- 系统默认生成
- 用户只做“校正”

---

## 7.4 角色系统（Character System）

### 核心概念：角色锚定

> 角色一旦锁定，不允许在生成阶段修改外观。

### 角色属性

| 属性 | 是否锁定   |
| ---- | ---------- |
| 外观 | 是         |
| 服装 | 是         |
| 色彩 | 是         |
| 性格 | 否（参考） |

### 角色制品

- Character Profile（JSON）
- Reference Image（母图）

---

## 7.5 角色母图生成（Reference Image）

### 功能

- 生成角色标准形象

### 规则

- 每角色仅 1 张
- 必须人工确认
- 所有生成必须引用

---

## 7.6 漫画生成引擎（Panel Generator）

### 核心设计（关键）

#### 第一格

```
Text + Reference Image → Panel_01
```

#### 后续格

```
Previous Panel Image + Edit Instruction → Panel_N
```

### 设计原则

- 禁止纯 Text-to-Image
- 强制 Edit-based Generation

---

## 7.7 一致性控制系统（Continuity Guard）

### 检测维度（V1）

| 维度     | 方法             | Hard Fail |
| -------- | ---------------- | --------- |
| 角色     | Vision Embedding | 是        |
| 服装颜色 | Histogram        | 是        |
| 风格     | Embedding        | 否        |
| 姿态     | Pose             | 否        |

### 判断逻辑

```
if similarity < threshold:
    retry
else:
    accept
```

### 重试策略

- Prompt 强化
- 更换 Seed
- 回退角色母图
- 最大 3 次

---

## 7.8 排版与导出模块（Layout & Export）

### 支持格式

- Webtoon（纵向）
- 单页 PNG
- PDF

### 功能

- 自动顺序
- 对话气泡
- 模板化布局

---

## 8. 技术架构（简版）

```
Frontend
  ↓
Orchestrator（状态机）
  ↓
LLM（文本）
  ↓
Image API（Nano Banana）
  ↓
Vision Guard
  ↓
Layout Engine
```

---

## 9. API 设计（示例）

### 生成单格漫画

`POST /panels/generate`

```json
{
  "reference_image_id": "ref_01",
  "previous_panel_id": "panel_02",
  "instruction": "robot bends down to pick up kitten"
}
```

---

## 10. 成本与性能预期

| 剧集            | 预期      |
| --------------- | --------- |
| 单剧集 API 调用 | 25–35 次 |
| 单剧集生成时长  | ≤ 5 分钟 |
| 自动重试率      | ≤ 30%    |

---

## 11. 风险与应对

| 风险     | 应对             |
| -------- | ---------------- |
| 角色漂移 | 强制 edit + 回锚 |
| 成本过高 | 长度限制         |
| 用户误用 | UI 能力提示      |

---

## 12. 产品一句话定位（对内）

> **这是一个“以一致性为核心能力”的漫画生成系统，而不是画画工具。**

---

## 13. 下一步建议

- 技术 Demo（10 格单角色）
- Prompt 与阈值调优
- 再进入多角色能力探索

---

# 附录：增强漫画表现力补充 PRD / CRD（Action Comic Mode）

> 文档类型：**CRD（Change Requirement Document）**
> 适用对象：产品经理 / 技术经理 / 架构师
> 作用：在不推翻现有 PRD 的前提下，引入「高表现力漫画（战斗 / 动作）」能力

---

## CRD-01 背景与变更目标

### 变更背景

现有 PRD 已支持：

- 故事 → 分镜 → 一致性漫画生成
- 适合日常叙事、生活向、轻剧情内容

但在以下高价值场景中表现力不足：

- 机甲 / 战斗 / 动作漫画
- 高强度情绪与冲突表达
- 需要拟声词、速度线、爆炸效果的专业漫画语言

### 变更目标

> **在不破坏原有系统稳定性的前提下，引入“高表现力漫画模式”**

- 不新增模型训练
- 不破坏原有普通漫画流程
- 通过模块化增强实现

---

## CRD-02 变更范围说明

### 新增能力（Additive）

| 能力              | 类型   | 是否影响原功能 |
| ----------------- | ------ | -------------- |
| 动作语义分镜      | 新模块 | 否             |
| 漫画特效引擎      | 新模块 | 否             |
| 拟声词 / 气泡叠加 | 新模块 | 否             |
| 一致性策略配置    | 扩展   | 否             |

### 不变部分（No Change）

- 剧集管理模块
- 角色锚定（Reference Image）机制
- Edit-based 图像生成链
- 基础一致性检测框架

---

## CRD-03 新增模式定义：Action Comic Mode

### 模式说明

| 模式                   | 描述               |
| ---------------------- | ------------------ |
| Normal Comic           | 现有模式，偏叙事   |
| **Action Comic** | 新增，高表现力漫画 |

### 模式切换方式

- 剧集级配置
- 创建剧集时选择
- V1 不支持中途切换

```json
{
  "comic_mode": "action"
}
```

---

## CRD-04 新增模块一：动作语义规划器（Action Planner）

### 模块定位

> 位于 Storyboard 与 Panel Generator 之间的 **语义增强层**

### 输入

```json
{
  "panel_id": 3,
  "action": "robot attacks monster"
}
```

### 输出（新增制品）

```json
{
  "panel_id": 3,
  "action_semantic": {
    "category": "mecha_combat",
    "phase": "melee_attack",
    "intensity": "high",
    "camera": "dynamic_close",
    "fx_profile": "impact_heavy"
  }
}
```

### 设计原则

- 不替换原 action 字段
- 仅作为增强信息
- 后续模块按需消费

---

## CRD-05 新增模块二：漫画特效引擎（Comic FX Engine）

### 模块职责

> 负责**非角色、非构图**的漫画表现元素

### 特效类型（V1）

| 类型         | 说明     |
| ------------ | -------- |
| speed_lines  | 速度线   |
| impact_burst | 冲击爆发 |
| explosion    | 爆炸纹理 |
| energy_glow  | 能量光效 |

### 输入示例

```json
{
  "panel_id": 3,
  "fx": [
    { "type": "impact_burst", "strength": 0.8 },
    { "type": "speed_lines", "direction": "forward" }
  ]
}
```

### 技术约束

- 后处理阶段执行
- 不影响一致性判断
- 不参与模型生成

---

## CRD-06 新增模块三：拟声词 / 文本叠加（SFX & Text Overlay）

### 设计原则

> **文本是漫画语言，不是生成内容**

### 支持内容

- 拟声词（ドカ!! / ガキッ!!）
- 叫喊台词

### 输入示例

```json
{
  "panel_id": 3,
  "sfx": {
    "text": "ドカ!!",
    "style": "bold_japanese",
    "position": "impact_center"
  }
}
```

### 说明

- 独立于图像生成
- 支持多语言
- 可模板化

---

## CRD-07 一致性控制策略扩展（Consistency Profile）

### 背景

动作漫画中姿态变化剧烈，需放宽部分一致性约束。

### 新增配置

```json
{
  "profile": "action_comic",
  "character_similarity_threshold": 0.85,
  "color_similarity_threshold": 0.9,
  "pose_weight": 0.2,
  "style_weight": 0.4
}
```

### 规则说明

- 角色身份仍为 Hard Fail
- 姿态不作为失败条件
- 风格一致性保持中等权重

---

## CRD-08 更新后的整体流程（增强版）

```
Story Input
 → Storyboard Engine
 → Action Planner（新增）
 → Character Anchor
 → Panel Generator（Edit-based）
 → Comic FX Engine（新增）
 → SFX & Text Overlay（新增）
 → Consistency Guard（Profile-aware）
 → Layout Engine
```

---

## CRD-09 对现有 PRD 的影响评估

| 维度         | 影响               |
| ------------ | ------------------ |
| 原功能稳定性 | 无影响             |
| 成本         | 小幅增加（后处理） |
| 复杂度       | 系统内部增加       |
| 用户学习成本 | 无（模式化）       |

---

## CRD-10 交付与里程碑建议

### MVP 交付顺序

1. Action Planner（只读语义）
2. Comic FX Engine（2–3 种特效）
3. Consistency Profile 切换
4. SFX Overlay（基础模板）

### 验收标准

- 同一角色在 5+ 战斗分镜中外观一致
- 动作表现力显著增强
- 不影响普通漫画剧集

---

## 附录：一句话说明（给老板 / 投资人）

> **这是一次“表现力升级”，不是系统重写。**
> 我们在原有稳定生成能力之上，引入了专业漫画语言层。

---

# 附录二：漫画 → 动漫视频导出补充 PRD / CRD（Video Export Mode）

> 文档类型：**CRD（Change Requirement Document）**
> 适用对象：产品经理 / 技术经理 / 架构师
> 目标：在现有“一致性漫画生成系统”基础上，**低风险升级为动漫视频生成能力**

---

## CRD-V01 背景与升级动机

### 背景

现有系统已支持：

- 角色一致的连续漫画生成
- 动作语义分镜（Action Planner）
- 漫画特效与文字叠加（Comic FX / SFX Overlay）

在此基础上，用户自然产生以下需求：

> **“我生成的漫画，能不能直接动起来？”**

### 核心升级目标

- 复用现有漫画产物
- 不引入高风险的文生视频直出
- 保证角色一致性与画风稳定
- 控制成本与失败率

---

## CRD-V02 核心设计原则（铁律）

### 原则 1：漫画 ≠ 视频生成输入

> **任何参与视频生成的帧，必须不包含文字、气泡、拟声词等 UI 元素**

### 原则 2：视频能力是“导出模式”，不是新创作模式

- 视频生成依赖漫画分镜与角色锚定
- 不允许绕过漫画流程直接生成视频

### 原则 3：关键帧驱动，而非逐字生成

> 视频是由“漫画 Panel → 动画关键帧 → 补帧”生成

---

## CRD-V03 新增模式定义：Video Export Mode

### 模式说明

| 模式                   | 描述                       |
| ---------------------- | -------------------------- |
| Comic Export           | 现有：导出静态漫画         |
| **Video Export** | 新增：导出动漫视频（Beta） |

### 用户触发方式

```
[ 导出 ]
 ├─ PNG / PDF
 └─ MP4（动漫视频）
```

---

## CRD-V04 新增制品定义（Artifacts）

### Panel 双版本制品（关键）

| 制品              | 用途         |
| ----------------- | ------------ |
| panel_X_clean.png | 视频生成输入 |
| panel_X_comic.png | 漫画展示     |

### 文字与拟声词时间轴

```json
{
  "panel_id": 3,
  "timeline": [
    {
      "type": "sfx",
      "text": "ドカ!!",
      "start_ms": 400,
      "duration_ms": 300,
      "animation": "shake"
    }
  ]
}
```

---

## CRD-V05 新增模块一：动画规划器（Animation Planner）

### 模块定位

> 位于 Panel Generator 之后，Video 系统之前

### 输入

```json
{
  "from_panel": 3,
  "to_panel": 4,
  "action_semantic": {
    "type": "mecha_combat",
    "intensity": "high"
  }
}
```

### 输出

```json
{
  "clip": {
    "duration_ms": 800,
    "motion": "fast_forward",
    "camera": "shake_small",
    "easing": "ease_out"
  }
}
```

---

## CRD-V06 新增模块二：补帧引擎（Frame Interpolator）

### 实现路线（V1）

#### 路线 A：传统补帧（默认）

- Optical Flow / 深度补帧模型
- 稳定、低成本

#### 路线 B：AI 视频模型（增强）

- Image-to-Video
- 仅用于关键战斗片段

---

## CRD-V07 新增模块三：视频合成器（Video Composer）

### 职责

- 拼接动画片段
- 添加镜头震动 / 模糊
- 叠加 SFX / 台词动画
- 音频接口预留

### 输出

- MP4 / WebM

---

## CRD-V08 更新后的整体流程（含视频）

```
Story
 → Storyboard
 → Action Planner
 → Panel Generator
 → Comic FX Engine
 → SFX Overlay（漫画）
 → 【Video Export Trigger】
 → Clean Panels
 → Animation Planner
 → Frame Interpolator
 → Video Composer
 → Video Output
```

---

## CRD-V09 一致性与质量控制（视频阶段）

### 视频阶段一致性原则

- 不重新生成角色
- 不改变构图
- 仅插值与轻量运动

### 失败处理

| 问题     | 处理           |
| -------- | -------------- |
| 帧抖动   | 降低补帧强度   |
| 形变     | 回退至静态切换 |
| 成本过高 | 降帧率         |

---

## CRD-V10 对现有系统的影响评估

| 维度       | 影响             |
| ---------- | ---------------- |
| 原漫画功能 | 无影响           |
| 成本       | 中等（视频阶段） |
| 复杂度     | 子系统增加       |
| 用户体验   | 明显提升         |

---

## CRD-V11 阶段性落地建议

### Phase 1（MVP）

- 5–10 秒视频
- 仅线性动作
- 无音频

### Phase 2

- 关键战斗增强
- 音效叠加

### Phase 3

- 配音 / BGM
- 自动剪辑

---

## 附录：一句话对外说明

> **我们不是“用 AI 画动画”，而是“让漫画自然地动起来”。**
