# AI生成Shot Timeline规划方案

> **文档说明**：本文档详细描述了如何实现基于分镜信息通过AI自动生成合理的Shot Timeline规划，包括Phase数量、时间位置、包含动作/镜头/光线/特效等完整视觉元素。用户确认timeline规划后，系统将直接生成拼图（4/6/9宫格，根据Phase数量自动选择最精简的布局）。**注意**：Sora 2 API只支持一张参考图（`input_reference`），如果有拼图，优先使用拼图作为Sora的唯一参考图（替代起始帧）；如果没有拼图，使用起始帧作为参考图。

## 实施清单

- [ ] 创建AI分析模块 `src/lib/ai/shotTimelinePlanner.ts`，实现`generateShotTimelinePlan()`函数，使用Gemini分析分镜信息生成timeline规划
- [ ] 创建API端点 `src/app/api/episodes/[id]/panels/[panelId]/shot-timeline/route.ts`，提供POST接口返回timeline规划
- [ ] 在`config/ai.yaml`中添加`shot_timeline_analysis`模型配置
- [ ] 在`src/types/keyframes.ts`中添加`ShotTimelinePlan`和`ShotTimelinePhase`接口定义
- [ ] 在`src/hooks/panels/useVideoConfig.ts`中添加`handleGenerateShotTimeline()`函数
- [ ] 在`src/components/episode/panel-detail/KeyframeSection.tsx`中添加智能生成按钮和预览功能
- [ ] 扩展`SoraPromptInput`接口，添加`shotTimeline`字段，并在生成Sora prompt时整合Phase信息，使用专业格式（参考sora.prompt示例）
- [ ] 更新`config/sora-templates.yaml`，支持动态`shotTimeline`字段
- [ ] 创建`src/lib/image/keyframeGrid.ts`，实现直接生成拼图功能（根据Phase描述和参考图一次性生成4/6/9宫格拼图，自动选择最精简的布局）
- [ ] 扩展`referenceCollector`，支持将keyframe grid作为参考图

## 一、概述

### 1.1 什么是Shot Timeline？

Shot Timeline（镜头时间轴）是用于控制单个Sora视频clip内部完整视觉演变的关键帧系统。它不仅包含动作序列，还涵盖：

- **Action（动作）**：角色的动作和表演
- **Camera（镜头）**：镜头运动、焦距、景别
- **Lighting（光线）**：时间、色调、关键光源
- **VFX（特效）**：视觉特效和氛围

### 1.2 核心概念区分

- **PanelKeyframe（关键帧）**：时间点（时刻）+ 图片
  - 代表某个时间点的视觉状态
  - 示例：`timeRatio: 0.5, timeSec: 5` = 5秒时刻的图片和描述

- **ShotTimelinePhase（时间段）**：从关键帧A到关键帧B的时间段
  - 代表一个完整的视觉演变阶段
  - 包含该时间段的完整描述（action, camera, lighting, vfx等）
  - 示例：`0.0-0.5` = 从0秒到5秒的时间段

- **关系**：每个关键帧对应一个Phase的开始，相邻关键帧之间形成一个Phase

### 1.3 核心价值

1. **精确控制视觉演变** - 在视频的不同时间段定义关键视觉状态
2. **确保视觉连贯性** - 通过关键帧之间的过渡，生成流畅的视觉序列
3. **支持专业视频生成** - 将完整的视觉信息传递给Sora，生成高质量视频

## 二、系统架构

### 2.1 数据流

```
分镜信息输入
  ├─ 起始帧图片 (imageUrl)
  ├─ 动作描述 (action)
  ├─ 场景描述 (sceneDescription)
  ├─ 故事上下文 (previousShotContext)
  ├─ 气氛/情绪 (mood, emotion)
  ├─ 时长 (duration)
  ├─ 镜头信息 (cameraMotion, cameraType, focalLength等)
  ├─ 视觉增强信息 (visualEnrichment)
  └─ 上一个分镜信息（如果存在）
  ↓
  AI分析引擎 (generateShotTimelinePlan)
  ↓
  Shot Timeline规划（Phase定义）
  ├─ Phase数量 (最多9个Phase)
  ├─ Phase列表（每个Phase包含）
  │   ├─ 起始时间点 (timeSec, 支持小数)
  │   ├─ 结束时间点 (timeSec, 支持小数)
  │   ├─ label (Phase标题，格式：Phase N 或 Phase N - 描述性名称，如"Phase 1 - Arrival Drift"，N从1开始编号)
  │   ├─ sceneDescription (画面描述：场景、角色状态、环境等视觉元素)
  │   ├─ action (详细动作描述：该时间段内的具体动作和表演)
  │   ├─ dialogue (对白：该时间段内的角色对白，格式：'角色名：台词')
  │   ├─ narration (旁白：该时间段内的旁白文本)
  │   ├─ description (综合视觉描述：包含动作、镜头、光线、特效等，可由sceneDescription和action组合生成)
  │   ├─ cameraInfo (镜头技术参数：焦距、运动方式等)
  │   └─ purpose (该Phase的目的说明)
  ↓
  用户确认/编辑
  ↓
  转换为Sora Prompt格式 (formatShotTimeline)
  ↓
  收集参考图（起始帧、角色、场景、物品）
  ↓
  根据Phase数量自动选择最精简的布局（4/6/9宫格）
  ↓
  直接生成拼图作为参考图（根据Phase描述 + 参考图一次性生成）
```

### 2.2 核心组件

- **AI分析模块**: `src/lib/ai/shotTimelinePlanner.ts` - 负责生成timeline规划
- **格式转换模块**: `src/lib/video/shotTimelineFormatter.ts` - 将Phase列表转换为Sora prompt格式
- **拼图生成模块**: `src/lib/image/keyframeGrid.ts` - 根据Phase描述和参考图（起始帧、角色、场景、物品）直接生成4/6/9宫格拼图（使用图像模型如nano banana，根据Phase数量自动选择最精简的布局）
- **参考图收集模块**: `src/lib/video/referenceCollector.ts` - 收集拼图生成所需的参考图（起始帧、角色、场景、物品）
- **API端点**: `src/app/api/episodes/[id]/panels/[panelId]/shot-timeline/route.ts` - 提供生成timeline规划的API
- **UI集成**: 在现有的`KeyframeSection.tsx`中添加"智能生成Timeline"按钮

## 三、AI分析实现

### 3.1 Prompt设计

```
你是一位专业的AI视频镜头时间轴规划专家，拥有10年的动态漫画制作经验。现在你需要为一个分镜生成Shot Timeline（镜头时间轴），总时长是${duration}秒，用于控制单个Sora视频clip内部的完整视觉演变（包括动作、镜头运动、光线、特效等）。

## 分镜信息
- 动作描述：${action}
- 场景描述：${sceneDescription}
- 情绪/气氛：${emotion || '未指定'} / ${mood || '未指定'}
- 镜头运动：${cameraMotion || '未指定'}
- 景别：${cameraType || '未指定'}
- 焦距：${focalLength || '未指定'}
- 对白：${dialogue || '无'}
- 旁白：${narration || '无'}
- 视觉增强信息：${visualEnrichment ? JSON.stringify(visualEnrichment) : '无'}
${previousPanelContext ? `\n## 上一个分镜信息（用于连贯性分析）\n- 结束动作：${previousPanel.action}\n- 结束情绪：${previousPanel.emotion || '未指定'}\n- 镜头运动：${previousPanel.cameraMotion || '未指定'}\n- 转场类型：${previousPanel.transitionType || 'cut'}` : ''}

## 任务要求
分析上述分镜信息，生成Shot Timeline规划。这个Timeline将用于Sora视频生成prompt中，帮助AI理解镜头在时间轴上的完整视觉演变（包括动作、镜头运动、光线、特效等）。

要求：
1. 识别动作的关键转折点（如"开始推门"、"门半开"、"门完全打开"），将这些转折点作为Phase的边界
2. 根据动作复杂度决定Phase数量（最多9个Phase）：
   - 简单动作：1-2个Phase
   - 中等动作：2-4个Phase
   - 复杂动作：4-6个Phase
   - 极复杂动作：6-9个Phase（不超过9个）
3. 每个Phase的时间长度可以是0.5秒、1秒、2秒等任意值，取决于动作节奏：
   - 快速动作：0.5-1秒每个Phase
   - 正常动作：1-3秒每个Phase
   - 缓慢动作：3-5秒每个Phase
4. **时间格式**（参考文档示例）：
   - 可以使用整数秒格式：`0-7秒`、`7-15秒`
   - 或精确小数格式：`0.00–2.40`、`2.40–4.00`
   - 每个Phase包含：起始时间、结束时间、景别、动作、镜头运动等信息
5. **每个Phase需要包含**（完整视觉和叙事元素）：
   - 起始时间点和结束时间点
   - **画面描述**（Scene Description）：该Phase的详细视觉画面描述（包含动作、角色状态、环境等）
   - **详细动作描述**（Action）：该时间段内的具体动作和表演
   - **对白**（Dialogue）：该时间段内的角色对白（如果有，格式：'角色名：台词'）
   - **旁白**（Narration）：该时间段内的旁白文本（如果有）
   - 镜头技术参数（Camera：焦距、运动方式，可从cameraMotion/cameraType推断）
   - 光线和氛围（Lighting：时间、色调、关键光源等）
   - 特效描述（VFX：如有需要，描述视觉特效）
   - Phase的目的说明（Purpose）
6. **每个Phase代表一个完整的时间段**，从起始时间点到结束时间点
${previousPanelContext ? `7. 考虑与上一个分镜的连贯性：\n   - 动作是否连续\n   - 情绪/氛围的过渡需求\n   - 镜头运动的连贯性\n   - 转场类型的影响` : ''}

## 输出格式
返回JSON格式，不包含任何额外解释文本，只返回JSON内容：
{
  "phaseCount": 数字,
  "phases": [
    {
      "startTime": 绝对秒数（支持小数，如0.00）,
      "endTime": 绝对秒数（支持小数，如2.40）,
      "label": "Phase标题（格式：Phase N 或 Phase N - 描述性名称，如'Phase 1 - Arrival Drift'、'Phase 2 - Door Opening'，N从1开始编号）",
      "sceneDescription": "该Phase的画面描述（包含场景、角色状态、环境等视觉元素）",
      "action": "该Phase的详细动作描述（该时间段内的具体动作和表演）",
      "dialogue": "该Phase的对白（如果有，格式：'角色名：台词'，如'小舞：荣荣，我们可以一起玩吗？'）",
      "narration": "该Phase的旁白（如果有，如'阳光明媚的午后，两个女孩在草地上相遇'）",
      "description": "该Phase的综合视觉描述（包含动作、镜头运动、焦点、光线、氛围等，参考专业分镜脚本格式，可由sceneDescription和action组合生成）",
      "cameraInfo": "镜头技术参数（如'35mm, slow push-in'或'50mm, static'，可从cameraMotion/cameraType推断）",
      "purpose": "该Phase的目的说明（如'establish setting and tone'或'create human focal moment'）"
    }
  ],
  "reasoning": "简要说明为什么这样规划timeline（1-2句话）"
}
```

### 3.2 Phase数量策略

```typescript
function determinePhaseCount(
  duration: number,
  action: string,
  actionComplexity: 'simple' | 'moderate' | 'complex',
  hasEmotionChange: boolean,
  hasSceneChange: boolean
): number {
  // 基础数量：基于时长（更密集的分布）
  let baseCount: number;
  if (duration < 10) {
    baseCount = Math.floor(duration / 2.5); // 每2.5秒一个Phase
  } else if (duration < 20) {
    baseCount = Math.floor(duration / 4); // 每4秒一个Phase
  } else {
    baseCount = Math.floor(duration / 6); // 每6秒一个Phase
  }
  
  // 动作复杂度调整
  if (actionComplexity === 'complex') baseCount += 2;
  else if (actionComplexity === 'moderate') baseCount += 1;
  
  // 情绪变化
  if (hasEmotionChange) baseCount += 1;
  
  // 场景变化
  if (hasSceneChange) baseCount += 1;
  
  // 限制范围：最少1个Phase，最多9个Phase
  const maxCount = 9; // 单个分镜内部最多9个Phase
  return Math.max(1, Math.min(baseCount, maxCount));
}
```

### 3.3 Phase时间分配策略

- **第一个Phase**: 从0.0秒开始（使用panel的起始帧图片作为参考）
  - 如果存在上一个分镜且转场类型为fade/dissolve，可能需要考虑淡入效果
  - 如果上一个分镜的动作还在继续，第一个Phase应该体现动作的延续

- **中间Phase**: 根据动作转折点分布（不是均匀分布）
  - 识别动作的关键时刻（如"开始推门"、"门半开"）作为Phase边界
  - 考虑情绪变化点
  - 考虑镜头运动的关键时刻
  - **每个Phase的时间长度可以是0.5秒、1秒、2秒等任意值**，取决于动作的节奏

- **最后一个Phase**: 结束于duration秒（可选，如果panel有endImageUrl可作为参考）

**Phase时间长度要求**：

- **没有最小长度限制**（因为用于单个clip内部，不是分段生成）
- Phase长度根据动作节奏决定：
  - 快速动作：0.5-1秒每个Phase
  - 正常动作：1-3秒每个Phase
  - 缓慢动作：3-5秒每个Phase

## 四、Shot Timeline格式转换

### 4.1 目标格式（参考sora.prompt）

参考 `docs/sora/sora.prompt` 中的专业格式：

```
0.00–2.40 — "Arrival Drift" (32 mm, shoulder-mounted slow dolly left)
Camera slides past platform signage edge; shallow focus reveals traveler mid-frame looking down tracks. Morning light blooms across lens; train headlights flare softly through mist. Purpose: establish setting and tone, hint anticipation.

2.40–4.00 — "Turn and Pause" (50 mm, slow arc in)
Cut to tighter over-shoulder arc as train halts; traveler turns slightly toward camera, catching sunlight rim across cheek and phone screen reflection. Eyes flick up toward something unseen. Purpose: create human focal moment with minimal motion.
```

**格式特点**：

1. 时间格式：`0.00–2.40`（精确到小数点后两位，用–连接）
2. 标题：`"Arrival Drift"`（带引号的描述性标题，对应Phase的label）
3. 技术参数：`(32 mm, shoulder-mounted slow dolly left)`（镜头焦距、运动方式）
4. 详细描述：多行描述，包含镜头运动、焦点、光线、氛围等
5. Purpose：明确说明该时间段（Phase）的目的

### 4.2 数据结构定义

```typescript
// src/types/keyframes.ts

/**
 * Shot Timeline规划结果
 */
export interface ShotTimelinePlan {
  phaseCount: number;
  phases: ShotTimelinePhase[];
  reasoning?: string;
}

/**
  * Shot Timeline Phase（时间段）
  * 代表一个完整的时间段，包含该时间段内的完整视觉描述
  */
export interface ShotTimelinePhase {
  startTime: number;      // 开始时间（秒）
  endTime: number;        // 结束时间（秒）
  label: string;          // Phase标题（格式：Phase N 或 Phase N - 描述性名称，如"Phase 1 - Opening"）
  sceneDescription: string; // 画面描述（场景、角色状态、环境等视觉元素）
  action: string;         // 详细动作描述（该时间段内的具体动作和表演）
  dialogue?: string | null; // 对白（该时间段内的角色对白，格式：'角色名：台词'）
  narration?: string | null; // 旁白（该时间段内的旁白文本）
  description: string;    // 综合视觉描述（包含action/camera/lighting/vfx，可由sceneDescription和action组合生成）
  cameraInfo: string;    // 镜头技术参数
  purpose: string;        // 该Phase的目的说明
}
```

### 4.3 转换函数实现

```typescript
// src/lib/video/shotTimelineFormatter.ts

import type { PanelKeyframe } from '@/types/keyframes';
import type { ShotTimelinePhase } from '@/types/keyframes';

/**
  * 将keyframes转换为ShotTimelinePhase列表
  */
export function keyframesToPhases(
  keyframes: PanelKeyframe[],
  duration: number
): ShotTimelinePhase[] {
  if (!keyframes || keyframes.length === 0) {
  return [];
  }
  
  // 按时间排序
  const sorted = [...keyframes].sort((a, b) => a.timeRatio - b.timeRatio);
  
  const phases: ShotTimelinePhase[] = [];
  
  for (let i = 0; i < sorted.length; i++) {
  const kf = sorted[i];
  const startTime = kf.timeSec ?? (kf.timeRatio * duration);
  const nextKf = sorted[i + 1];
  const endTime = nextKf 
  ? (nextKf.timeSec ?? (nextKf.timeRatio * duration))
  : duration;
  
  phases.push({
  startTime: Number(startTime.toFixed(2)),
  endTime: Number(endTime.toFixed(2)),
  label: kf.label || getDefaultLabel(i, sorted.length),
  cameraInfo: (kf as any).cameraInfo || '',
  description: kf.action || '',
  purpose: (kf as any).purpose || getDefaultPurpose(i, sorted.length),
  startKeyframeId: kf.id,
  endKeyframeId: nextKf?.id
  });
  }
  
  return phases;
}

/**
  * 将keyframes转换为专业格式的Shot Timeline（参考sora.prompt示例）
  */
export function formatShotTimeline(
  keyframes: PanelKeyframe[],
  duration: number,
  baseAction: string,
  cameraMotion?: string | null,
  cameraType?: string | null,
  focalLength?: string | null,
  visualEnrichment?: any
): string {
  if (!keyframes || keyframes.length === 0) {
  // 无keyframes时，使用简单格式
  return `- [0.00–${duration.toFixed(2)}]: ${baseAction}`;
  }
  
  // 先转换为Phase列表
  const phases = keyframesToPhases(keyframes, duration);
  
  // 为每个Phase补充完整信息
  const enrichedPhases = phases.map((phase, index) => {
  const kf = keyframes.find(k => k.id === phase.startKeyframeId);
  if (!kf) return phase;
  
  // 提取cameraInfo（从keyframe的扩展字段或panel信息推断）
  const cameraInfo = extractCameraInfo(kf, cameraMotion, cameraType, focalLength);
  
  // 构建详细描述（结合visualEnrichment等信息）
  const description = buildDetailedDescription(
  kf.action || baseAction,
  kf,
  visualEnrichment,
  cameraMotion
  );
  
  return {
  ...phase,
  cameraInfo: cameraInfo || phase.cameraInfo,
  description: description || phase.description,
  purpose: (kf as any).purpose || phase.purpose
  };
  });
  
  // 格式化为专业格式
  // Phase编号格式标准化：确保label包含Phase编号
  return enrichedPhases.map((phase, index) => {
  const phaseNumber = index + 1; // 从1开始编号
  const timeRange = `${phase.startTime.toFixed(2)}–${phase.endTime.toFixed(2)}`;
  
  // 如果label不包含Phase编号，自动添加
  let title = phase.label || `Phase ${phaseNumber}`;
  if (!title.startsWith('Phase ')) {
  title = `Phase ${phaseNumber} - ${title}`;
  }
  
  const camera = phase.cameraInfo ? ` (${phase.cameraInfo})` : '';
  const purpose = phase.purpose ? ` Purpose: ${phase.purpose}.` : '';
  
  return `${timeRange} — "${title}"${camera}\n${phase.description}${purpose}`;
  }).join('\n\n');
}

/**
  * 提取镜头信息
  */
function extractCameraInfo(
  kf: PanelKeyframe,
  cameraMotion?: string | null,
  cameraType?: string | null,
  focalLength?: string | null
): string {
  // 优先使用keyframe中的cameraInfo（如果AI生成时提供了）
  if ((kf as any).cameraInfo) {
  return (kf as any).cameraInfo;
  }
  
  // 否则从panel信息推断
  const parts: string[] = [];
  
  if (focalLength) {
  parts.push(focalLength);
  } else if (cameraType) {
  // 根据cameraType推断焦距
  const focalMap: Record<string, string> = {
  'extreme-close-up': '85mm',
  'close-up': '50mm',
  'medium-close-up': '35mm',
  'medium': '35mm',
  'medium-wide': '24mm',
  'wide': '24mm',
  'extreme-wide': '16mm'
  };
  const inferred = focalMap[cameraType] || '35mm';
  parts.push(inferred);
  } else {
  parts.push('35mm'); // 默认
  }
  
  // 添加运动方式
  if (cameraMotion) {
  const motionMap: Record<string, string> = {
  'zoom_in': 'slow push-in',
  'zoom_out': 'slow pull-out',
  'pan_left': 'slow dolly left',
  'pan_right': 'slow dolly right',
  'shake': 'handheld',
  'static': 'static'
  };
  parts.push(motionMap[cameraMotion] || cameraMotion);
  } else {
  parts.push('static');
  }
  
  return parts.join(', ');
}

/**
  * 构建详细描述
  */
function buildDetailedDescription(
  baseAction: string,
  kf: PanelKeyframe,
  visualEnrichment?: any,
  cameraMotion?: string | null
): string {
  let desc = baseAction;
  
  // 添加镜头运动描述
  if (cameraMotion) {
  const motionDesc: Record<string, string> = {
  'zoom_in': 'Camera slowly pushes in.',
  'zoom_out': 'Camera slowly pulls out.',
  'pan_left': 'Camera slides left.',
  'pan_right': 'Camera slides right.',
  'shake': 'Handheld camera with subtle movement.',
  'static': 'Camera remains static.'
  };
  desc = `${motionDesc[cameraMotion] || ''} ${desc}`;
  }
  
  // 添加视觉增强信息
  if (visualEnrichment) {
  if (visualEnrichment.staging) {
  const { foreground, midground, background } = visualEnrichment.staging;
  if (foreground) desc += ` Foreground: ${foreground}.`;
  if (midground) desc += ` Midground: ${midground}.`;
  if (background) desc += ` Background: ${background}.`;
  }
  
  if (visualEnrichment.lighting) {
  const { time, tone, key } = visualEnrichment.lighting;
  if (time) desc += ` ${time} light.`;
  if (tone) desc += ` ${tone} tone.`;
  if (key) desc += ` Key light: ${key}.`;
  }
  }
  
  return desc.trim();
}

/**
  * 提取Purpose
  */
function extractPurpose(kf: PanelKeyframe, index: number, total: number): string {
  // 优先使用keyframe中的purpose（如果AI生成时提供了）
  if ((kf as any).purpose) {
  return (kf as any).purpose;
  }
  
  // 否则根据位置推断
  if (index === 0) {
  return 'establish setting and tone';
  } else if (index === total - 1) {
  return 'complete the action sequence';
  } else {
  return 'show key transition moment';
  }
}

/**
 * 获取默认标签
 * 格式：Phase 1, Phase 2, ..., Phase N（从1开始编号）
 */
function getDefaultLabel(index: number, total: number): string {
  // 标准化编号格式：Phase 1, Phase 2, ..., Phase N
  const phaseNumber = index + 1;
  if (index === 0) return `Phase ${phaseNumber} - Opening`;
  if (index === total - 1) return `Phase ${phaseNumber} - Closing`;
  if (index === Math.floor(total / 2)) return `Phase ${phaseNumber} - Transition`;
  return `Phase ${phaseNumber}`;
}

/**
  * 获取默认Purpose
  */
function getDefaultPurpose(index: number, total: number): string {
  if (index === 0) {
  return 'establish setting and tone';
  } else if (index === total - 1) {
  return 'complete the action sequence';
  } else {
  return 'show key transition moment';
  }
}
```

### 4.4 输出示例

**格式1：专业格式**（参考sora.prompt）：

```
Shot Timeline:

0.00–2.40 — "Phase 1 - Arrival Drift" (35mm, slow push-in)
画面描述：角色站在门口，准备推门。Camera slowly pushes in. 浅景深聚焦在角色身上。晨光从门缝透入，营造期待氛围。
动作：角色站在门口，手放在门把手上，准备推门。
Purpose: establish setting and tone, hint anticipation.

2.40–5.00 — "Phase 2 - Door Opening" (50mm, static)
画面描述：角色开始推门，门缓缓打开。Camera remains static. 捕捉门打开的瞬间。光线逐渐增强，门后的场景逐渐显现。
动作：角色推动门把手，门缓缓打开，光线从门缝中透出。
对白：角色："终于到了。"
Purpose: show key transition moment.

5.00–10.00 — "Phase 3 - Entry" (35mm, slow dolly forward)
画面描述：门完全打开，角色进入房间。Camera slowly pushes forward. 深景深展现房间全貌。
动作：门完全打开，角色迈步进入房间，环顾四周。
旁白：阳光洒满整个房间，一切都显得那么熟悉。
Purpose: complete the action sequence.
```

**说明**：

- 每个Phase代表一个完整的时间段
- Phase编号格式：`Phase N`（N从1开始，如Phase 1, Phase 2, ..., Phase N）
- 标题格式：`Phase N` 或 `Phase N - 描述性名称`（如"Phase 1 - Arrival Drift"），由AI生成或用户编辑
- 时间格式：`起始时间–结束时间`（精确到小数点后两位，如`0.00–2.40`）
- 包含完整的视觉和叙事元素：
  - **画面描述**（Scene Description）：场景、角色状态、环境等视觉元素
  - **动作描述**（Action）：该时间段内的具体动作和表演
  - **对白**（Dialogue）：角色对白（格式：'角色名：台词'）
  - **旁白**（Narration）：旁白文本
  - **镜头、光线、特效**：技术参数和视觉增强

**格式2：Grid格式**（参考9Grids.prompt，用于4/6/9宫格，使用统一拼图标注格式，根据Phase数量自动选择）：

```
[C01 | 0.00–1.50s | Opening Impact]
画面描述：角色站在门口，准备推门。
动作：角色站在门口，手放在门把手上，准备推门。
Camera: slow push-in, shallow focus.
FX: morning light bloom, anticipation atmosphere.

[C02 | 1.50–3.00s | Door Opening]
画面描述：角色开始推门，门缓缓打开。
动作：角色推动门把手，门缓缓打开。
对白：角色："终于到了。"
Camera: static, centered framing.
FX: light gradually intensifies.

[C03 | 3.00–10.00s | Entry]
画面描述：门完全打开，角色进入房间。
动作：门完全打开，角色迈步进入房间，环顾四周。
旁白：阳光洒满整个房间，一切都显得那么熟悉。
Camera: slow dolly forward, deep focus.
FX: reveal full room.
```

**注意**：拼图标注格式统一为 `C01, C02, ..., C09`：
- **4宫格**：`C01, C02, C03, C04`（如 `[C01 | 0.00–1.50s | ...]`）
- **6宫格**：`C01, C02, ..., C06`（如 `[C01 | 0.00–1.50s | ...]`）
- **9宫格**：`C01, C02, ..., C09`（如 `[C01 | 0.00–1.50s | ...]`）
- 时间格式为 `起始时间–结束时间`（精确到小数点后两位）。
- **布局选择**：根据Phase数量自动选择最精简的布局（1-4个用4宫格，5-6个用6宫格，7-9个用9宫格）。

**格式3：简单格式**（参考文档示例，用于6宫格，使用C01-C06标注）：

```
0-7秒：远景。绚丽的草地上，阳光明媚，宁荣荣（天真）身着日常装，手持发光的七彩琉璃珠，独自玩耍，镜头缓慢拉近。
7-15秒：中景。小舞（活泼）身着日常装，蹦蹦跳跳地跑向宁荣荣，面带笑容，伸出手（邀请）："荣荣，我们可以一起玩吗？"镜头跟随小舞的跑动，最后定格在两人之间。
```

## 五、关键帧拼图生成（4/6/9宫格）

### 5.1 拼图生成策略

根据Phase数量自动选择最精简的拼图布局（选择能容纳所有Phase的最小宫格）：

- **1-4个Phase**：生成4宫格（2x2网格）
- **5-6个Phase**：生成6宫格（2x3网格）
- **7-9个Phase**：生成9宫格（3x3网格）

**选择原则**：选择能容纳所有Phase的最小的宫格布局，避免浪费空间。

### 5.2 拼图生成实现

根据文档分析（`docs/sora/动作序列6宫格图.prompt`），系统将根据Phase描述直接生成拼图（使用图像模型如nano banana），无需先生成单个关键帧图像。

```typescript
// src/lib/image/keyframeGrid.ts

import type { ShotTimelinePhase } from '@/types/keyframes';
import type { StyleContext } from '@/lib/style/profiles';
import { unifiedAI } from '@/lib/ai/unifiedClient';
import { getEffectiveModel } from '@/lib/config/server';

export interface GridGenerationOptions {
  layout?: 'auto' | '4grid' | '6grid' | '9grid'; // 'auto'表示根据Phase数量自动选择
  aspectRatio?: string; // '16:9' | '1:1'
  styleContext?: StyleContext;
  characterDescription?: string;
  startFrameImageUrl?: string; // 起始帧图片（必需，作为主要视觉参考）
  referenceImages?: Array<{ data: string; mimeType: string; label: string }>; // 参考图列表（必需，包含角色、场景、物品等）
  imageGenModel?: string;
}

/**
 * 根据Phase数量自动决定最精简的拼图布局
 * 选择原则：选择能容纳所有Phase的最小的宫格布局，避免浪费空间
 */
function determineGridLayout(phaseCount: number): '4grid' | '6grid' | '9grid' {
  if (phaseCount <= 4) {
    return '4grid'; // 2x2 = 4个格子，适合1-4个Phase
  } else if (phaseCount <= 6) {
    return '6grid'; // 2x3 = 6个格子，适合5-6个Phase
  } else {
    return '9grid'; // 3x3 = 9个格子，适合7-9个Phase（最多9个Phase）
  }
}

/**
 * 生成Shot Timeline拼图（根据Phase描述）
 * 使用图像模型（如nano banana）直接生成4/6/9宫格拼图
 * 这是主要的拼图生成方式，无需先生成单个关键帧图像
 */
export async function generateTimelineGridDirectly(
  phases: ShotTimelinePhase[],
  options: GridGenerationOptions
): Promise<ImageGenerationResult> {
  const { layout: layoutOption, styleContext, characterDescription, startFrameImageUrl, referenceImages, imageGenModel } = options;
  
  // 自动决定布局（如果未指定或为'auto'）
  const layout = layoutOption === 'auto' || !layoutOption 
    ? determineGridLayout(phases.length)
    : layoutOption;
  
  // 决定布局参数
  let columns: number;
  let rows: number;
  
  if (layout === '4grid') {
    columns = 2;
    rows = 2; // 4宫格：2x2
  } else if (layout === '6grid') {
    columns = 3;
    rows = 2; // 6宫格：2x3
  } else {
    columns = 3;
    rows = 3; // 9宫格：3x3
  }
  
  const gridCount = columns * rows;
  
  // 限制Phase数量
  const processPhases = phases.slice(0, gridCount);
  
  // 构建拼图生成Prompt（参考动作序列6宫格图.prompt）
  const { composeStylePrompt } = await import('@/lib/style/profiles');
  const { sanitizeGenerationText } = await import('@/lib/ai/contentSanitizer');
  
  const style = styleContext ? await composeStylePrompt(styleContext) : null;
  const safeCharDesc = characterDescription ? await sanitizeGenerationText(characterDescription) : '';
  
  // 构建每个格子的描述（参考动作序列6宫格图.prompt格式）
  // 拼图标注格式统一：C01-C09（6宫格用C01-C06，9宫格用C01-C09）
  const gridLabels = Array.from({ length: gridCount }, (_, i) => `C${String(i + 1).padStart(2, '0')}`);
  
  const phaseDescriptions = processPhases.map((phase, index) => {
  const gridLabel = gridLabels[index];
  const timeRange = `${phase.startTime.toFixed(1)}-${phase.endTime.toFixed(1)}秒`;
  
  // 构建完整的Phase描述（包含画面描述、动作、对白、旁白）
  let desc = '';
  if (phase.sceneDescription) {
  desc += `画面描述：${phase.sceneDescription}。`;
  }
  if (phase.action) {
  desc += `动作：${phase.action}。`;
  }
  if (phase.dialogue) {
  desc += `对白：${phase.dialogue}。`;
  }
  if (phase.narration) {
  desc += `旁白：${phase.narration}。`;
  }
  if (phase.cameraInfo) {
  desc += `镜头：${phase.cameraInfo}。`;
  }
  
  // 格式：标注编号 | 时间范围 | 完整描述
  return `${gridLabel} | ${timeRange} | ${desc}`;
  }).join('\n');
  
  // 拼图标注格式统一：C01-C09
  const labelRange = `C01到C${String(gridCount).padStart(2, '0')}`;
  const gridName = layout === '4grid' ? '4宫格' : layout === '6grid' ? '6宫格' : '9宫格';
  
  let prompt = `你是一位专业的漫画分镜师，创建一个${columns}x${rows}网格（${gridCount}个）布局的${gridName}故事分镜图，宽高比是16:9，每张分镜图尺寸需要一样，请严格遵守以下的[通用规则]，并根据[分镜画面要求]依次把${labelRange}的图片生成在一张图上，共${gridCount}个画面，按顺序排列，不需要多余的分镜图。

[通用规则]
${style ? `风格：${style.positive}。避免：${style.negative}。` : '风格：干净利落的漫画风格，构图充满强烈的视觉冲击力。'}
${safeCharDesc ? `角色描述：${safeCharDesc}。人物要严格根据角色描述输出，保持一致性。` : ''}
每个分镜的左上角，标注分镜编号，格式为：${labelRange}（例如：C01, C02, ..., C${String(gridCount).padStart(2, '0')}）。
画面不需要出现任何文字，也不需要出现对白、旁白的文字描述。

[分镜画面要求]
${phaseDescriptions}`;

  // 准备参考图（必需，用于保证视觉一致性）
  // 参考图优先级：起始帧 > 角色 > 场景 > 物品
  const allReferenceImages: Array<{ data: string; mimeType: string; label: string }> = [];
  
  // 1. 起始帧（必需，作为主要视觉参考）
  if (startFrameImageUrl) {
  allReferenceImages.push({
  data: startFrameImageUrl,
  mimeType: 'image/png',
  label: 'start_frame'
  });
  } else {
  console.warn('[generateTimelineGridDirectly] Missing startFrameImageUrl, visual consistency may be affected');
  }
  
  // 2. 其他参考图（角色、场景、物品等，必需）
  if (referenceImages && referenceImages.length > 0) {
  // 按优先级排序：角色 > 场景 > 物品
  const sortedRefs = referenceImages.sort((a, b) => {
  const priority = { 'character': 1, 'scene': 2, 'item': 3, 'other': 4 };
  const aPriority = priority[a.label?.split(':')[0]?.toLowerCase() as keyof typeof priority] || 4;
  const bPriority = priority[b.label?.split(':')[0]?.toLowerCase() as keyof typeof priority] || 4;
  return aPriority - bPriority;
  });
  allReferenceImages.push(...sortedRefs);
  } else {
  console.warn('[generateTimelineGridDirectly] Missing referenceImages, character/scene/item consistency may be affected');
  }
  
  // 调用图像生成模型
  const targetModel = getEffectiveModel(imageGenModel || 'image_generation', 'image');
  
  const result = await unifiedAI.models.generateImage({
  prompt,
  referenceImages: allReferenceImages.length > 0 ? allReferenceImages : undefined,
  usageContext: 'shot_timeline_grid',
  aspectRatio: options.aspectRatio || '16:9',
  modelOverride: targetModel
  });
  
  return {
  imageData: result.imageData,
  mimeType: result.mimeType,
  prompt
  };
}

/**
  * 根据Phase描述构建拼图Prompt（用于nano banana等支持grid生成的模型）
  * 这是一个辅助函数，用于构建Prompt文本
  */
async function buildGridPrompt(
  phases: ShotTimelinePhase[],
  layout: '4grid' | '6grid' | '9grid',
  styleContext?: StyleContext,
  characterDescription?: string
): Promise<string> {
  const { composeStylePrompt } = await import('@/lib/style/composer');
  const { sanitizeGenerationText } = await import('@/lib/ai/generationSanitizer');
  
  // 决定布局参数
  let columns: number;
  let rows: number;
  
  if (layout === '4grid') {
    columns = 2;
    rows = 2; // 4宫格：2x2
  } else if (layout === '6grid') {
    columns = 3;
    rows = 2; // 6宫格：2x3
  } else {
    columns = 3;
    rows = 3; // 9宫格：3x3
  }
  
  const gridCount = columns * rows;
  
  const processPhases = phases.slice(0, gridCount);
  
  // 构建每个格子的描述（参考动作序列6宫格图.prompt格式）
  // 拼图标注格式统一：C01-C09（6宫格用C01-C06，9宫格用C01-C09）
  const gridLabels = Array.from({ length: gridCount }, (_, i) => `C${String(i + 1).padStart(2, '0')}`);
  
  const phaseDescriptions = processPhases.map((phase, index) => {
  const gridLabel = gridLabels[index];
  const timeRange = `${phase.startTime.toFixed(1)}-${phase.endTime.toFixed(1)}秒`;
  
  // 构建完整的Phase描述（包含画面描述、动作、对白、旁白）
  let desc = '';
  if (phase.sceneDescription) {
  desc += `画面描述：${phase.sceneDescription}。`;
  }
  if (phase.action) {
  desc += `动作：${phase.action}。`;
  }
  if (phase.dialogue) {
  desc += `对白：${phase.dialogue}。`;
  }
  if (phase.narration) {
  desc += `旁白：${phase.narration}。`;
  }
  if (phase.cameraInfo) {
  desc += `镜头：${phase.cameraInfo}。`;
  }
  
  // 格式：标注编号 | 时间范围 | 完整描述
  return `${gridLabel} | ${timeRange} | ${desc}`;
  }).join('\n');
  
  const style = styleContext ? await composeStylePrompt(styleContext) : null;
  const safeCharDesc = characterDescription ? await sanitizeGenerationText(characterDescription) : '';
  
  // 拼图标注格式统一：C01-C09
  const labelRange = `C01到C${String(gridCount).padStart(2, '0')}`;
  const gridName = layout === '4grid' ? '4宫格' : layout === '6grid' ? '6宫格' : '9宫格';
  
  return `你是一位专业的漫画分镜师，创建一个${columns}x${rows}网格（${gridCount}个）布局的${gridName}故事分镜图，宽高比是16:9，每张分镜图尺寸需要一样，请严格遵守以下的[通用规则]，并根据[分镜画面要求]依次把${labelRange}的图片生成在一张图上，共${gridCount}个画面，按顺序排列，不需要多余的分镜图。

[通用规则]
${style ? `风格：${style.positive}。避免：${style.negative}。` : '风格：干净利落的漫画风格，构图充满强烈的视觉冲击力。'}
${safeCharDesc ? `角色描述：${safeCharDesc}。人物要严格根据角色描述输出，保持一致性。` : ''}
每个分镜的左上角，标注分镜编号，格式为：${labelRange}（例如：C01, C02, ..., C${String(gridCount).padStart(2, '0')}）。
画面不需要出现任何文字，也不需要出现对白、旁白的文字描述。

[分镜画面要求]
${phaseDescriptions}`;
}
```

**使用场景**：

- 用户确认timeline规划后，系统自动调用`generateTimelineGridDirectly()`生成拼图
- **拼图作为Sora参考图**：Sora 2 API只支持一张参考图（`input_reference`）。如果有拼图，优先使用拼图作为Sora的唯一参考图（替代起始帧）；如果没有拼图，使用起始帧作为参考图
- 如果用户需要重新生成，可以修改timeline规划后重新生成整个拼图

**参考图要求**（必需，用于保证视觉一致性）：

拼图生成时需要提供以下参考图，确保生成的拼图与分镜信息保持一致：

1. **起始帧图片**（必需）：
   - Panel的起始帧图片（`panel.imageUrl`）
   - 作为主要视觉参考，确保拼图的第一格与起始帧一致

2. **角色参考图**（必需）：
   - 根据Phase描述中出现的角色，收集对应的角色参考图
   - 优先级：portrait类型 > 其他已确认的参考图
   - 使用`collectPanelReferenceImages()`或类似函数收集

3. **场景参考图**（推荐）：
   - Panel所属场景的场景参考图（`panel.scene?.episodeLocation?.imageUrl`）
   - 确保场景环境的一致性

4. **物品参考图**（可选）：
   - 场景中的物品参考图（`panel.scene?.items`）
   - Panel中的物品参考图（`panel.items`）
   - 如果Phase描述中涉及特定物品，建议包含

**参考图优先级**：起始帧 > 角色 > 场景 > 物品

**注意事项**：

- 需要图像模型支持grid生成（如nano banana/Gemini Image）
- 参考图对于保证视觉一致性至关重要，建议始终提供起始帧和角色参考图
- 生成的拼图可以保存，后续可以提取单个格子作为关键帧图像（可选功能）

### 5.3 拼图用途

根据文档分析（`docs/sora/sora视频生成分析.md`），Shot Timeline可以通过两种方式体现：

**方式1：在Prompt中体现**（主要方式）

- 将Shot Timeline转换为文字描述，整合到Sora prompt中
- 格式参考`sora.prompt`中的"Optimized Shot List"

**方式2：在参考图中体现**（6/9宫格拼图）

- 处理流程：
  ```
  前提: 上下文描述（动作，故事背景等） + 分镜总时长(可选)
  "shot timeline" 单独处理的
    -->
  "shot timeline" + ( 首帧 + 参考图：角色 > 场景 > 物品) 
    =>[nano banana]
    4/6/9拼图（根据Phase数量自动选择）
    -->
    1. 4/6/9拼图 ONLY（根据Phase数量自动选择，作为Sora的唯一参考图）
    2. "shot timeline"文字描述整合到Sora prompt中（参考sora.prompt中的"Optimized Shot List"格式）
    => [sora]（Sora只接受一张参考图：拼图或起始帧）
  ```
  
  **关键点**：
  - 拼图生成时**必须**提供起始帧和参考图（角色、场景、物品）
  - 参考图优先级：起始帧 > 角色 > 场景 > 物品
  - 使用`collectPanelReferenceImages()`函数收集所有相关参考图


**关键经验**：

- 4宫格拼图：2x2网格布局，宽高比16:9，每个Phase对应一个格子（标注格式：C01, C02, C03, C04）
- 4宫格拼图：2x2网格布局，宽高比16:9，每个Phase对应一个格子（标注格式：C01, C02, C03, C04）
- 6宫格拼图：2x3网格布局，宽高比16:9，每个Phase对应一个格子（标注格式：C01, C02, ..., C06）
- 9宫格拼图：3x3网格，最多9个Phase，格式：`[C01 | 0.00–1.50s | Opening Impact]`
- **拼图标注格式统一**：`C01, C02, ..., C09`（所有宫格统一使用C01-C09格式）
  - **4宫格**：`C01, C02, C03, C04`（每个格子左上角标注）
  - **6宫格**：`C01, C02, ..., C06`（每个格子左上角标注）
  - **9宫格**：`C01, C02, ..., C09`（每个格子左上角标注）
- **自动选择原则**：根据Phase数量自动选择最精简的布局（1-4个用4宫格，5-6个用6宫格，7-9个用9宫格）
- **Sora参考图选择**：Sora 2 API只支持一张参考图。如果有shot timeline拼图，优先使用拼图；如果没有拼图，使用起始帧。其他参考图（角色、场景、物品）用于生成拼图，不直接传递给Sora
- 拼图生成时机：用户确认timeline规划后，直接一次性生成拼图（根据Phase描述，无需先生成关键帧图像）

## 六、与Sora Prompt的整合

### 6.1 扩展SoraPromptInput接口

```typescript
export interface SoraPromptInput {
  // ... 现有字段
  /** Shot Timeline from keyframes (formatted string) */
  shotTimeline?: string | null;
}
```

### 6.2 更新模板

在 `config/sora-templates.yaml` 中：

```yaml
NARRATIVE_CINEMA: |
  STYLE: NARRATIVE_CINEMA
  ${previousShotContext|Previous: ${previousShotContext}}
  Scene: ${settingContext|${styleConfig.globalTone|Cinematic setting}}
  ${characterContext|Character: ${characterContext}}
  ${emotion|Emotion: ${emotion}}
  ${rhythmTag|Pacing: ${rhythmTag}}
  ${styleConfig.globalTone|Tone: ${styleConfig.globalTone}}
  Camera: ${cameraType|Medium Shot}, ${cameraMotion|Slow gimbal push-in}, ${focalLength|35mm}, ${depthOfField|medium depth of field}
  ${styleConfig.cameraContext|Camera Language: ${styleConfig.cameraContext}}
  Lighting: ${timeOfDay|Time: ${timeOfDay}. }${enrichment.lighting|${styleConfig.lightingContext|Cinematic lighting, natural looking}}${enrichment.atmosphere|, ${enrichment.atmosphere}}
  Color Grade: ${enrichment.visualDetails|${styleConfig.colorContext|Cinematic grade, film look}}${enrichment.mood|, ${enrichment.mood}}
  Texture/Film: ${enrichment.texture|${styleConfig.textureContext|Film grain, cinematic texture}}
  ${aspectRatio|Aspect Ratio: ${aspectRatio}}
  ${enrichmentContext|Details: ${enrichmentContext}}
  Shot Timeline:
  ${shotTimeline|${timeSegments|默认分段格式}}
  ${negativePrompt|Quality & Constraints: ${negativePrompt}}
```

### 6.3 在生成Sora prompt时整合

在 `src/lib/video/promptGenerationService.ts` 或 `src/lib/video/aiSoraPrompt.ts` 中：

```typescript
// 如果panel有keyframes，转换为shotTimeline
if (panel.keyframes) {
  const keyframes = parsePanelKeyframes(panel.keyframes);
  if (keyframes.length > 0) {
  inputContext.shotTimeline = formatShotTimeline(
  keyframes,
  inputContext.duration || 5,
  inputContext.action,
  inputContext.cameraMotion,
  inputContext.cameraType,
  inputContext.focalLength,
  inputContext.enrichmentContext
  );
  }
}
```

### 6.4 拼图作为Sora参考图

**重要说明**：Sora 2 API只支持一张参考图（`input_reference`），不能同时传递多张参考图。

**参考图策略**：系统支持 `referenceStrategy` 配置（在剧集设置中）：
- `SINGLE_FRAME`（默认）：仅使用起始帧作为参考图
- `SMART_GRID`：将所有参考图（起始帧、角色、场景、物品）拼接为一张网格图作为参考图

**Shot Timeline拼图的优先级逻辑**（在 `src/lib/videoAdapters/sora2Adapter.ts` 或 `src/lib/taskHandlers/videoQueue.ts` 中实现）：

1. **如果有shot timeline拼图**：
   - **优先使用shot timeline拼图**作为Sora的唯一参考图（替代起始帧或SMART_GRID网格图）
   - Shot timeline拼图包含多个Phase的时序视觉信息，比简单的参考图网格更有价值

2. **如果没有shot timeline拼图**：
   - 如果 `referenceStrategy === "SMART_GRID"`：使用 `generateReferenceGrid()` 将所有参考图拼接为网格图
   - 如果 `referenceStrategy === "SINGLE_FRAME"`：使用起始帧（`panel.imageUrl`）作为参考图

**实现位置**：
- 在 `src/lib/taskHandlers/videoQueue.ts` 中，检查 `episode.referenceStrategy` 和是否存在 shot timeline 拼图
- 优先级：shot timeline拼图 > SMART_GRID网格图 > 起始帧

## 七、文件修改清单

### 7.1 新建文件

1. **`src/lib/ai/shotTimelinePlanner.ts`**

  - `generateShotTimelinePlan()` - 核心AI分析函数
  - `analyzeActionComplexity()` - 分析动作复杂度
  - `determinePhaseCount()` - 决定Phase数量
  - `distributePhaseTimings()` - 分配Phase的时间位置
  - `analyzeContinuity()` - 分析上一个分镜的连贯性
  - `buildContinuityPrompt()` - 构建包含上一个分镜信息的Prompt

2. **`src/lib/video/shotTimelineFormatter.ts`**

  - `formatShotTimeline()` - 将Phase列表转换为专业格式的Sora prompt
  - `extractCameraInfo()` - 提取镜头信息
  - `buildDetailedDescription()` - 构建详细描述（包含action/camera/lighting/vfx）
  - `extractPurpose()` - 提取Purpose说明

3. **`src/lib/image/keyframeGrid.ts`**

  - `generateTimelineGridDirectly()` - 根据Phase描述和参考图直接生成拼图（使用图像模型如nano banana）
  - `buildGridPrompt()` - 构建拼图生成Prompt（用于nano banana等模型）
  - `determineGridLayout()` - 根据Phase数量自动决定最精简的布局（4/6/9宫格）
    - **布局选择逻辑**：1-4个Phase用4宫格（2x2），5-6个用6宫格（2x3），7-9个用9宫格（3x3）
    - **选择原则**：选择能容纳所有Phase的最小的宫格布局，避免浪费空间
  - **参考图要求**：必须提供起始帧和参考图（角色、场景、物品）以确保视觉一致性

4. **`src/app/api/episodes/[id]/panels/[panelId]/shot-timeline/route.ts`**

  - `POST /api/episodes/[id]/panels/[panelId]/shot-timeline`
  - 接收panel信息，查询上一个分镜信息（如果存在）
  - 调用AI分析，返回timeline规划

### 7.2 修改文件

1. **`src/lib/video/aiSoraPrompt.ts`**

  - 扩展`SoraPromptInput`接口，添加`shotTimeline`字段
  - 在生成prompt时，如果有keyframes，调用`formatShotTimeline()`转换

2. **`src/lib/video/promptGenerationService.ts`**

  - 在调用`generateSoraPrompt()`前，检查panel是否有keyframes
  - 如果有，转换为`shotTimeline`并传入

3. **`config/sora-templates.yaml`**

  - 更新模板，支持`${shotTimeline}`字段
  - 将"Action Timeline:"改为"Shot Timeline:"（或"Optimized Shot List"）
  - 提供默认格式作为fallback

4. **`src/lib/video/referenceCollector.ts`**

  - 扩展`collectPanelReferenceImages()`函数，用于收集拼图生成所需的参考图
  - 参考图收集顺序：起始帧 > 角色 > 场景 > 物品
  - 在生成拼图时调用此函数，将收集的参考图传递给`generateTimelineGridDirectly()`
  - 在`src/lib/taskHandlers/videoQueue.ts`或`src/lib/videoAdapters/sora2Adapter.ts`中实现参考图选择逻辑：
    - **优先级1**：如果有shot timeline拼图，优先使用拼图作为Sora的唯一参考图
    - **优先级2**：如果没有shot timeline拼图，根据`episode.referenceStrategy`：
      - `SMART_GRID`：使用`generateReferenceGrid()`将所有参考图拼接为网格图
      - `SINGLE_FRAME`（默认）：使用起始帧作为参考图

5. **`src/types/keyframes.ts`**

  - 添加`ShotTimelinePlan`接口
  - 添加`ShotTimelinePhase`接口（用于表示时间段）
  - 扩展`PanelKeyframe`接口，支持`cameraInfo`和`purpose`字段（可选）

6. **`src/components/episode/panel-detail/KeyframeSection.tsx`**

  - 添加"智能生成Timeline"按钮
  - 添加加载状态
  - 接收timeline规划后，显示预览（不立即生成图像）
  - 显示Phase信息（时间段、标题、描述）
  - 用户确认后，根据Phase数量自动选择布局并生成拼图（4/6/9宫格）

7. **`src/hooks/panels/useVideoConfig.ts`**

  - 添加`handleGenerateShotTimeline()`函数
  - 调用API获取timeline规划
  - 更新panel的timeline规划字段（Phase列表，不含图像）

### 7.3 配置文件

**`config/ai.yaml`**

- 添加`shot_timeline_analysis`模型配置
- 使用`getEffectiveModel("shot_timeline_analysis", "text")`获取模型

## 八、用户体验流程

1. 用户在分镜详情页点击"智能生成Timeline"
2. 系统显示加载状态，调用AI分析
3. 显示timeline规划预览（时间轴上的Phase时间段和描述）
4. 用户可以：

  - 编辑Phase的起始时间和结束时间
  - 修改Phase的描述性标题（label，格式：Phase N 或 Phase N - 描述性名称）
  - 修改Phase的视觉描述
  - 添加/删除Phase

5. 用户点击"确认并生成拼图"，系统：
   - 收集分镜的起始帧图片
   - 收集相关参考图（使用`collectPanelReferenceImages()`）：
     - 角色参考图（根据Phase描述中出现的角色）
     - 场景参考图（Panel所属场景）
     - 物品参考图（场景和Panel中的物品）
   - 根据Phase数量自动选择最精简的布局：
     - 1-4个Phase：4宫格（2x2）
     - 5-6个Phase：6宫格（2x3）
     - 7-9个Phase：9宫格（3x3）
   - 根据Phase描述和参考图，直接生成拼图
6. 生成完成后，timeline显示在时间轴上，每个Phase显示为时间段（格式：`Phase 1: 0.00–2.40s`，内部使用Phase编号；拼图标注统一使用C01-C09格式）
7. **拼图使用**：

  - 根据Phase数量自动选择最精简的布局：
    - 1-4个Phase：生成4宫格（2x2），标注格式：C01, C02, C03, C04
    - 5-6个Phase：生成6宫格（2x3），标注格式：C01, C02, ..., C06
    - 7-9个Phase：生成9宫格（3x3），标注格式：C01, C02, ..., C09
  - 拼图标注统一使用C01-C09格式

8. **生成视频时，Shot Timeline自动整合到Sora prompt中**，使用专业格式（参考sora.prompt中的"Optimized Shot List"格式）
9. **拼图作为Sora参考图**：Sora 2 API只支持一张参考图（`input_reference`）。参考图选择逻辑：
   - **优先级1**：如果有shot timeline拼图，优先使用拼图作为Sora的唯一参考图（替代起始帧或SMART_GRID网格图）
   - **优先级2**：如果没有shot timeline拼图，根据剧集的`referenceStrategy`设置：
     - `SMART_GRID`：使用`generateReferenceGrid()`将所有参考图拼接为网格图
     - `SINGLE_FRAME`（默认）：使用起始帧作为参考图