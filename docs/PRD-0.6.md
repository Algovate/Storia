# Storia 产品需求文档（PRD · 0.6）— Architecture Upgrade

> **核心变更：确立 "ShotSpec First" 架构，实现“生产”与“组装”的解耦。**
> 
> 本文档基于 PRD-0.5 与 0.3 演进而来，重点解决**“静态漫”向“AI 视频”**跨越时的架构瓶颈。

---

## 一、 核心理念升级：ShotSpec First

### 1.1 背景与问题
在旧架构（0.5）中，RenderSpec 被视为单一事实来源（SSOT）。但随着对 AI 视频（即梦/Sora）需求的引入，我们发现：
*   **RenderSpec 信息丢失**：它只记录了“时间轴”（第几秒放什么图），丢失了“怎么动”（运动提示词、运镜参数）。
*   **生产无法反推**：仅仅知道一个镜头时长 3 秒，无法指导 AI 生成这 3 秒的视频内容。
*   **静态与动态的割裂**：静态漫只需组装，而 AI 视频需要繁重的“生产”过程。

### 1.2 新架构定义
**将“内容生产”与“视频组装”彻底解耦。**

1.  **Panel（分镜数据）**：**元数据层**。包含故事、画面、声音、动作的所有原始设定。
2.  **ShotSpec（生产说明书）**：**生产层（Production）**。指导“如何造出素材”。
    *   服务对象：AI 视频模型（即梦/Runway）、动画师。
    *   核心内容：动作 Prompt、运镜参数、参考图、时长、强度。
3.  **RenderSpec（组装说明书）**：**组装层（Assembly）**。指导“如何剪成片子”。
    *   服务对象：剪映、FFmpeg、非编软件。
    *   核心内容：时间轴、多轨道（画面/字幕/音效）、转场、特效。

---

## 二、 核心数据结构定义

### 2.1 ShotSpec (The Recipe for Creation)
> **“这个镜头长什么样？该怎么动？”**

一个 ShotSpec 对应一个独立的**生成的视频片段（Clip）**。

```json
{
  "episode_id": "proj_001",
  "shots": [
    {
      "id": "shot_01",
      "panel_id": "panel_01",
      "duration": 4.0,           // 预估生成时长
      "source_image": "url/clean_01.png", // 必须是 Clean 版（无气泡）
      "target_image": "url/clean_01_end.png", // 可选（用于首尾帧控制）
      
      // AI 生产指令 (Prompt Engineering)
      "prompt": {
        "action": "A cyberpunk detective turns head slowly, neon rain falling",
        "camera": "Zoom In, Pan Left",
        "atmosphere": "Cinematic lighting, gloomy"
      },
      
      // 原生参数 (针对火山/即梦 API)
      "params": {
        "model": "doubao-seedance-1-0-pro",
        "cfg_scale": 7.5,
        "motion_strength": 0.4
      }
    }
  ]
}
```

### 2.2 RenderSpec (The Blueprint for Assembly)
> **“这个素材什么时候进？什么时候出？”**

一个 RenderSpec 对应一条**时间轴（Timeline）**。

```json
{
  "episode_id": "proj_001",
  "fps": 30,
  "total_duration": 120.5,
  "tracks": [
    {
      "type": "video",
      "clips": [
        {
          "asset_id": "clip_shot_01.mp4", // 指向 ShotSpec 产出的素材
          "in_point": 0,
          "out_point": 4.0,
          "timeline_start": 0,
          "transition": { "type": "cross_dissolve", "duration": 0.5 }
        }
      ]
    },
    {
      "type": "audio",
      "clips": [...] // 包含对白(TTS)与音效(SFX)
    },
    {
      "type": "subtitle",
      "clips": [...]
    }
  ]
}
```

---

## 三、 新工作流（Workflow 2.0）

### 阶段 1：规划 (Review & Plan)
1.  用户完成漫画分镜（Panel）。
2.  系统自动生成默认的 **ShotSpec**（根据画面自动推导动作 Prompt）。
3.  用户微调 ShotSpec（例如：修改运镜方式，指定关键帧）。

### 阶段 2：生产 (Production)
1.  **分发任务**：系统读取 ShotSpec。
2.  **执行生成**：
    *   **静态漫模式**：跳过视频生成，直接使用图片作为素材。
    *   **AI 视频模式**：调用火山引擎 API（`doubao-seedance`），传入 Clean Image + Prompt。
    *   **3D 模式**：导出 JSON 给 Blender/UE。
3.  **回填资产**：生成的视频 URL 被回填到 ShotSpec 的结果字段中。

### 阶段 3：组装 (Assembly)
1.  **编译 Timeline**：系统根据 ShotSpec 的最终时长、以及用户的节奏设置，生成 **RenderSpec**。
2.  **渲染/导出**：
    *   **Web 预览**：前端基于 RenderSpec 实时播放。
    *   **本地导出**：调用 FFmpeg 根据 RenderSpec 合成 MP4。
    *   **工程导出**：导出为 CapCut / Premiere 工程 XML（基于 RenderSpec 转换）。

---

## 四、 外部系统集成策略

### 4.1 即梦 (Dreamina) / 火山引擎
鉴于即梦 App 无 API，我们采用**“企业级平替”**策略。

*   **功能对齐**：
    *   **视频 3.0 Fast** -> `doubao-seedance-1-0-pro-fast`
    *   **智能多帧 (首尾帧)** -> API 参数 `image_url` (Start) + `image_end_url` (End)
*   **集成方式**：
    *   **输入**：ShotSpec 中的 `source_image` (首帧) + `target_image` (尾帧，可选) + `prompt` (动作描述)。
    *   **输出**：MP4 URL，回填至 Panel 的 `videoUrl`。

### 4.2 剪映 (CapCut)
*   **集成方式**：通过 **RenderSpec 导出**。
*   **交付物**：结构化 ZIP 包（含素材 + 字幕 + EDL/XML）。

---

## 五、 对现有代码的重构建议

1.  **数据库**：
    *   扩展 `Panel` 表，增加 `shotSpec` 字段（JSON），存储动作指令。
    *   `Panel` 表中现有的 `cameraMotion` 等字段视为 ShotSpec 的一种“简易 UI 映射”。
2.  **API**：
    *   新增 `POST /api/episodes/:id/shots/generate`：用于触发 AI 视频生成（消费 ShotSpec）。
    *   更新 `POST /api/episodes/:id/export`：支持分别导出 ShotSpec (JSON) 和 RenderSpec (JSON)。
3.  **UI**：
    *   分镜详情页拆分为“画面设定”（Image）和“动态设定”（Motion）。

---

## 六、 总结
**ShotSpec First** 架构确立了 Storia 作为**“AI 视频前期中台”**的核心地位。
我们不再是一个简单的“拼图工具”，而是一个“发号施令的导演台”。
我们产出**指令（ShotSpec）**，让强大的 AI 模型（即梦/Sora）为我们打工，最后由我们**验收并剪辑（RenderSpec）**。
