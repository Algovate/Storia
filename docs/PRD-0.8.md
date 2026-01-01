# Storia 产品需求文档（PRD · 0.8）— AI Video Pre-production Engine

> **版本定位**：本版本 (v0.8) 确立了 Storia 从“漫画生成器”向**“AI 视频前期中台”**的战略升级，并整合了 ShotSpec First 架构。
> **核心变更**：引入 **ShotSpec First** 架构，实现**内容生产（Production）**与**视频组装（Assembly）**的彻底解耦。

---

## 一、产品基本信息

### 1.1 产品名称

**Storia** (AI Storyboard & Pre-production Engine)

### 1.2 产品定位

> **Storia 是一个“AI 导演中台”。
> 它让创作者在分镜（Panel）阶段完成对“画面、表演、运镜、声音”的所有决策，并生成标准化的工业指令（ShotSpec），指挥 AI 模型（如即梦/Sora）完成素材生产，最终输送给剪辑工具（如 CapCut）完成组装。**

---

## 二、产品目标与核心价值

### 2.1 核心价值

* **降低“导演”门槛**：用户只需关注故事和分镜，无需掌握复杂的 Prompt 工程或动画软件。
* **工业化标准资产**：输出的不是随意的素材，而是结构化的 ShotSpec（生产指令）和 RenderSpec（组装指令）。
* **一次创作，多端分发**：同一套分镜，既可生成静态漫，也可升级为 AI 动态视频，甚至输出给 3D 团队。

### 2.2 目标用户

* **核心用户**：AI 剧情号创作者、短视频编导。
* **进阶用户**：动画前期导演、MCN 内容团队。

---

## 三、产品整体架构 (Workflow 2.0)

我们采用**“漏斗式”**生产架构，数据精度逐层递增，决策成本逐层降低。

```mermaid
graph TD
    A["Story Engine"] -->|剧情大纲/脚本| B["Storyboard Engine"]
    B -->|Panel 分镜元数据| C["ShotSpec (生产层)"]
    C -->|Production 生产素材| D["Assets (图片/视频/音频)"]
    D -->|Assembly 组装逻辑| E["RenderSpec (组装层)"]
    E -->|Rendering| F["Final Output (MP4/Zip)"]
```

### 3.1 核心层级定义

#### 第一层：分镜层 (Storyboard / Panel)

* **性质**：**SSOT (Single Source of Truth)**。所有数据的源头。
* **内容**：故事脚本、画面描述、角色表演、运镜意图、声音规划。
* **交互**：用户在此层花费 90% 的时间（改图、改词、调整表演）。
* **可追溯性**：每个场景/分镜必须绑定来源证据与生成理由，支持回溯“为何出现”。
* **角色约束**：分镜显式记录出镜角色与排除角色，用于生成提示词的强约束。

#### 第二层：生产层 (ShotSpec)

* **性质**：**指令集 (Instructions)**。指导 AI "怎么干活"。
* **服务对象**：AI 视频模型（火山引擎/Runway）、AI 绘图模型、TTS 引擎。
* **关键数据**：
  * `prompt`: 包含动作、光影、风格的精确描述。
  * `camera`: 具体的运镜参数（Pan, Zoom, Tilt）。
  * `reference`: 首帧图（Start Image）与尾帧图（End Image）。
  * `params`: 模型特定参数（cfg_scale, motion_strength, seed）。

#### 第三层：组装层 (RenderSpec)

* **性质**：**工程表 (Timeline)**。指导剪辑软件 "怎么剪辑"。
* **服务对象**：FFmpeg, CapCut, Premiere。
* **关键数据**：
  * `timeline`: 绝对时间轴。
  * `tracks`: 视频轨、音效轨、字幕轨、特效轨。
  * `transitions`: 转场效果（叠化、黑场）。

---

## 四、 核心功能模块

### 4.1 剧情引擎 (Story Engine)

* **输入**：一句话灵感 / 小说片段。
* **输出**：标准剧本结构（场号、环境、角色、对白、动作）。

### 4.2 漫画分镜引擎 (Panel Engine)

* **角色一致性 (Anchor System)**：
  * 基于 Reference Image + Vision Embedding。
  * 支持“锁定/解锁”外观特征。
* **来源追溯 (Evidence Binding)**：
  * 对场景/分镜标注证据来源（原文片段或结构化脚本引用）。
  * 标注类型：`direct`（直接描写）、`implied`（间接暗示）、`inferred`（合理推断）。
  * 记录分镜生成理由（叙事推进/情绪铺垫/视觉化关键动作）。
* **角色清单与约束 (Character Constraints)**：
  * `characters_on_screen`：明确出镜角色列表及可见性（正面/侧面/模糊）。
  * `character_constraints`：允许/禁止的角色，作为提示词硬约束。
* **画面生成 (Edit-based)**：
  * 修改指令（Instruction-based Editing）而非单纯重绘。
  * 支持图层分离（人物/背景/气泡）。

### 4.3 动态规划器 (Motion Planner) **[NEW]**

> *原 Action Planner*

* **自动化 ShotSpec 生成**：
  * 根据 Panel 的静态画面，自动推导动作描述（如：“男人眼含泪水” -> “男人眼含泪水，缓慢眨眼，泪水滑落”）。
  * 自动从分镜构图推导运镜参数（如：特写 -> 缓慢推镜头）。
* **微调 UI**：用户可手动调整运镜方向、动作强度。

### 4.4 生产执行层 (Production Runtime) **[NEW]**
*   **静态模式**：直接使用 Panel 图片。
*   **动态模式 (AI Video)**：
    *   **适配器架构 (Adapter Pattern)**：
        *   系统通过 "Adapter" 隔离不同模型的差异。
        *   **Volcengine Adapter**：映射到 `doubao-seedance`，支持首尾帧控制。
        *   **Sora Adapter (预留)**：映射到 OpenAI Sora，支持物理引擎参数透传。
    *   **参数透传机制**：
        *   ShotSpec 提供 `params` 字段作为“方言插槽”。
        *   通用指令（如 Prompt）保证下限，原生参数（如即梦的 `motion_strength`）决定上限。
    *   **自动回填**：生成的 MP4 URL 自动写入 Panel 数据。

---

## 五、 一致性保障策略 (Consistency Strategy)

在长达 3 分钟以上的视频中，一致性是最大的挑战。Storia 采用 **"锚点 + 链式 + 约束"** 的三级防御体系。

### 5.1 静态一致性：角色锚点 (Character Anchor)
*   **原理**：每个角色生成一张“母图 (Master reference)”。
*   **机制**：
    *   **Vision Embedding**：提取母图的特征向量（FaceID + IP-Adapter）。
    *   **Hard Constraint**：在生成后续每一格分镜时，强制注入该特征向量。
    *   **效果**：无论在第 1 分钟还是第 3 分钟，主角的脸和衣服特征值保持数学级的一致。

### 5.2 叙事一致性：链式生成 (Chain Generation)
*   **原理**：`Panel N` 的生成不只看 Prompt，更参考 `Panel N-1`。
*   **机制**：
    *   **Image-to-Image**：利用上一格作为底图进行重绘（Inpainting/Outpainting）。
    *   **局部重绘**：只修改变化的区域（如：背景不变，只改表情）。
    *   **效果**：确保场景布局和光影在连续镜头中不跳变。

### 5.3 动态一致性：关键帧约束 (Keyframe Constraint)
*   **原理**：AI 视频生成的“崩坏”往往发生在其“自由发挥”的时候。
*   **机制**：
    *   **首尾帧锁定**：ShotSpec 强制传入 Storyboard 生成的 `Start Image` 和 `End Image`。
    *   **中间帧插值**：AI 模型（即梦/火山）仅被允许生成“首尾之间的过渡”。
    *   **效果**：视频被两张高质量的静态图“夹住”了，AI 无法凭空捏造不存在的物体，从而消除长镜头的幻觉。

---

## 六、 声音设计策略 (Audio Strategy)

在 "ShotSpec First" 架构中，声音同样遵循**“生产 vs 组装”**的分离原则。

### 5.1 语音 (Voice/Dialogue)
*   **生产层 (ShotSpec)**：
    *   **定义**：指定“谁、说什么、什么情绪”。
    *   **指令**：`{ "text": "快跑！", "character": "Hero_A", "emotion": "panicked" }`
    *   **执行**：调用 TTS 引擎（如 OpenAI/ElevenLabs）生成干声文件 (`voice_01.mp3`)。
*   **组装层 (RenderSpec)**：
    *   **定义**：指定“在第几秒出现”。
    *   **指令**：`{ "asset": "voice_01.mp3", "track": "voice", "start": 1.5 }`

### 5.2 音效 (SFX)
*   **生产层 (ShotSpec)**：
    *   **定义**：指定“面板内的动作触发音”。
    *   **指令**：`{ "prompt": "heavy metal door slamming shut", "duration": 2.0 }`
    *   **执行**：调用 AudioLDM 或检索音效库，生成/获取音效文件 (`sfx_slam.wav`)。
*   **组装层 (RenderSpec)**：
    *   **定义**：精确对齐画面动作（Sync）。
    *   **指令**：`{ "asset": "sfx_slam.wav", "track": "sfx", "sync_point": "shot_01_end" }`

### 5.3 背景音乐 (BGM)
*   **全局规划**：BGM 通常跨越多个镜头（Shot），因此它属于**场景（Scene）级**配置，而非单个 Shot 的属性。
*   **生产层**：根据场景的情绪标签（如 `mood: suspense`）检索或生成音乐。
*   **组装层 (RenderSpec)**：
    *   负责 BGM 的淡入淡出（Fade In/Out）和音量自动闪避（Auto-ducking，当人说话时降低 BGM 音量）。

---

## 六、 输出与集成策略

### 5.1 直接渲染 (Direct Output) — CapCut 不是必须的
*   **定位**：即使不使用剪辑软件，用户也可以直接在网页端下载成品视频。
*   **实现**：云端/本地调用 FFmpeg，将 RenderSpec 可视化为标准 MP4。
*   **适用场景**：快速预览、发朋友圈、对特效要求不高的剧情号内容。

### 5.2 工程导出 (Project Export) — 为专业上限服务
*   **定位**：赋能专业创作者进行“最后一公里”的精修。
*   **兼容性**：
    *   **CapCut (剪映)**：导出 `draft_content.json`，支持打开即修改。
    *   **Premiere/DaVinci**：导出 `Final Cut Pro XML` 或标准 `EDL`。
*   **适用场景**：需要精细调色、复杂特效合成、卡点剪辑的专业视频。

### 5.2 即梦 (Dreamina) “曲线救国”

鉴于即梦 App 无公开 API，我们通过其底层的**火山引擎 API** 实现同等能力。

* **策略**：用户在 Storia 中完成所有 ShotSpec 规划，点击“批量生成”，后台通过火山引擎 API 并行生产视频片段。用户无需打开即梦 App 逐个操作。

---

## 六、 风险控制与边界

### 6.1 做什么 (In Scope)

* ✅ **前期策划**：剧情、分镜、角色设定。
* ✅ **资产生产**：图片生成、短视频片段生成（Agent 代理）。
* ✅ **初剪**：基于规则的粗剪拼接。

### 6.2 不做什么 (Out of Scope)

* ❌ **精细剪辑**：不做复杂的非线性编辑（调色、修补、特效合成），交给剪映。
* ❌ **复杂物理模拟**：不做真正的 3D 物理渲染。
* ❌ **长视频生成**：不做一次性生成 1 分钟长镜头的模型，只做分镜头拼接。

---

## 七、 附录：核心数据示例

### Storyboard/Panel 示例
```json
{
  "scene_id": "scene_01",
  "scene_heading": "Night, Street, Exterior",
  "panels": [
    {
      "id": "panel_101",
      "visual_desc": "Wide shot, lone figure walking under neon signs, wet pavement.",
      "camera_intent": "static wide",
      "evidence_refs": [
        { "id": "E12", "type": "direct", "text": "He walked alone on the wet neon street." }
      ],
      "evidence_note": "Directly stated location and action in the story.",
      "shot_reason": "Establish location and mood before conflict.",
      "characters_on_screen": [
        { "name": "Protagonist_A", "visibility": "full", "facing": "back" }
      ],
      "character_constraints": {
        "include_only": ["Protagonist_A"],
        "exclude": ["Antagonist_B"]
      },
      "prompt_constraints": {
        "positive": ["Protagonist_A", "black trench coat", "neon street", "wet ground"],
        "negative": ["Antagonist_B", "crowd", "child"]
      }
    }
  ]
}
```

### ShotSpec 示例 (Video)
```json
{
  "id": "shot_101",
  "type": "video",
  "inputs": {
    "start_image": "https://storia.assets/panel_101_clean.png",
    "end_image": "https://storia.assets/panel_101_next_ref.png",
    "positive_prompt": "Cyberpunk city street, neon lights reflecting on wet ground, slow camera pan up, cinematic lighting, 4k, Protagonist_A, black trench coat",
    "negative_prompt": "distorted, blur, text, watermark, Antagonist_B, crowd, child"
  },
  "parameters": {
    "model": "volcengine-seedance-pro",
    "duration": 4.0,
    "fps": 24,
    "motion_level": 5
  }
}
```

### ShotSpec 示例 (Audio)
```json
// TTS (Voice)
{
  "id": "audio_101",
  "type": "audio_tts",
  "inputs": {
    "text": "It was a dark and stormy night...",
    "voice_id": "actor_cyber_male_01",
    "emotion": "gloomy",
    "speed": 0.9
  }
}

// SFX (Sound Generation)
{
  "id": "sfx_102",
  "type": "audio_sfx",
  "inputs": {
    "prompt": "heavy rain hitting metal roof, distant thunder",
    "duration": 5.0
  }
}
```

### RenderSpec 示例

```json
{
  "timeline": {
    "duration": 12.5,
    "tracks": [
      {
        "type": "video",
        "clips": [
          { "asset": "shot_101_result.mp4", "start": 0, "duration": 4.0, "transition_out": "fade" },
          { "asset": "shot_102_result.mp4", "start": 4.0, "duration": 3.5 }
        ]
      },
      {
        "type": "subtitle",
        "items": [
          { "text": "It was a rainy night...", "start": 0.5, "end": 3.5 }
        ]
      }
    ]
  }
}
```
