# 视频生成资产导出模式设计 (Video Assets Export Modes)

> 本质区别在于：**模型被“约束”的程度不同**，以及**约束的是时间、结构，还是内容本身**。

## 1. 首尾帧模式 (First & Last Frame) [已移除]
> *Note: Codebase simplified to support Omni Reference only as of Feb 2026. This mode is preserved in docs for reference but removed from implementation.*

**“我只关心结果”** —— 适合明确知道开始和结束长什么样的场景（如由于站着变坐下、白天变黑夜）。

## 2. 智能多帧模式 (Multi-frame Guidance / Smart Frames) [已移除]
> *Note: Codebase simplified to support Omni Reference only as of Feb 2026.*

**“过程不能错”** —— 适合动作复杂、叙事明确的场景（如打开电脑→输入密码→打开软件）。

## 3. 主体参考模式 (Subject Reference) [已移除]
> *Note: Codebase simplified to support Omni Reference only as of Feb 2026.*

**“人不能变”** —— 适合 IP 角色、固定人物、连续短视频统一主角。

## 4. 全能参考模式 (Omni Reference)
**“风格绝不能跑”** —— 适合商用广告、风格强烈的视频模板。

- **控制**: 一切 (主体 + 风格 + 构图 + 动作逻辑)
- **自由度**: ⭐ | **稳定性**: ⭐⭐⭐⭐⭐
- **文件夹结构**:
  ```text
  /Panel_001
    /assets
      start.jpg           # 首帧
      end.jpg             # 尾帧
      ref_video.mp4       # 动作/风格参考视频
      character.jpg       # 角色参考
    prompt.txt            # 组合指令
  ```

---

## 5. 轻量化导出 (JSON Mode) [解决慢速问题]
为了解决直接下载大量图片导致的导出缓慢问题，新增 **JSON 模式**。

- **机制**: 仅导出一个 `manifest.json` 文件，包含所有分镜的 Prompt 和图片/视频的**远程 URL (Yunwu/OSS)**。
- **优点**: 极速秒传，不消耗服务器带宽下载图片。
- **配合工具**:
  - 用户可直接将 URL 填入 Jimeng/Kling/Runway 的 "Import from URL" 功能。
  - 或使用提供的本地 Python/Shell 脚本读取 JSON 并批量下载。

**Manifest 结构示例**:
```json
{
  "episode": "My Episode",
  "panels": [
    {
      "id": "panel_1",
      "mode": "start_end",
      "assets": {
        "start_frame": "https://oss.../img1.jpg",
        "end_frame": "https://oss.../img2.jpg",
        "prompt": "A boy skating..."
      }
    }
  ]
}
```