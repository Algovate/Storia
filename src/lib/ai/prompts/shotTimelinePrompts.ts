
import type { ShotTimelineInput } from "@/lib/ai/shotTimelinePlanner";

// Shared Prompt Requirements
const PHASE_GENERATION_RULES = `
要求：
1. 识别动作的关键转折点作为Phase边界。
2. Phase数量适中，确保每个Phase都有明确的视觉变化。
3. **语言要求**：所有描述性文本（label, sceneDescription, action, description, purpose）**必须使用中文**。
4. **每个Phase包含**：
   - 起始/结束时间
   - **画面描述** (sceneDescription): 简洁具体的环境与构图描述 (中文)。
   - **动作描述** (action): 具体的动作与表演 (中文)。
   - **综合描述** (description): 整合动作、镜头、光影的综合描述 (中文)。
   - **相机的技术参数** (cameraInfo)
5. **简洁性**：所有描述必须精炼，不要写长篇大论。确保生成的JSON字符数在限制范围内。`;

const PHASE_OUTPUT_STRUCTURE = `
每个Phase的结构要求：
- startTime, endTime (绝对秒数)
- label (必须中文), sceneDescription (必须中文), action (必须中文), dialogue (原文), narration (原文/中文)
- description (综合视觉描述, 必须中文)
- cameraInfo, purpose (必须中文)
`;

/**
 * Build the AI prompt for Shot Timeline generation
 */
export function buildShotTimelinePrompt(input: ShotTimelineInput): string {
    const {
        action,
        sceneDescription,
        emotion,
        mood,
        cameraMotion,
        cameraType,
        focalLength,
        startFrameDescription,
        dialogue,
        narration,
        duration,
        visualEnrichment,
        previousPanelContext,
    } = input;

    let prompt = `你是一位专业的AI视频镜头时间轴规划专家。现在你需要为一个分镜生成Shot Timeline（镜头时间轴），总时长是${duration}秒。目标是生成一份结构清晰、逻辑连贯的Timeline，用于指导Sora视频生成。

**核心要求：JSON格式必须合法且完整。描述要准确、简洁，避免过度冗长导致输出截断。**

## 分镜信息
- 动作描述：${action}
- 场景描述：${sceneDescription || '未指定'}
- 情绪/气氛：${emotion || '未指定'} / ${mood || '未指定'}
- 镜头运动：${cameraMotion || '未指定'}
- 景别：${cameraType || '未指定'}
- 焦距：${focalLength || '未指定'}
- 首帧画面描述：${startFrameDescription || '未指定'}
- 对白：${dialogue || '无'}
- 旁白：${narration || '无'}
- 视觉增强信息：${visualEnrichment ? JSON.stringify(visualEnrichment) : '无'}`;

    if (startFrameDescription?.trim()) {
        prompt += `\n\n**首帧对齐**：Phase 1 须与首帧画面描述一致。`;
    }

    if (previousPanelContext) {
        prompt += `\n## 上一个分镜信息
- 结束动作：${previousPanelContext.action || '未指定'}
- 结束情绪：${previousPanelContext.emotion || '未指定'}
- 镜头运动：${previousPanelContext.cameraMotion || '未指定'}
- 转场类型：${previousPanelContext.transitionType || 'cut'}`;
    }

    const hasDialogue = !!dialogue && dialogue !== "无";
    const hasNarration = !!narration && narration !== "无";
    // const hasEmotion = !!emotion && emotion !== "未指定"; // unused currently

    // Logic for phase count suggestion
    // More aggressive phase count: approx 1 phase every 1.5s is a good baseline for detailed video
    let suggestedMin = Math.max(2, Math.floor(duration / 2));
    let suggestedMax = Math.max(3, Math.ceil(duration / 1.2));

    // For very short clips, keep it simple
    if (duration < 2.5) {
        suggestedMin = 1;
        suggestedMax = 2;
    } else if (duration < 5) {
        suggestedMin = 2;
        suggestedMax = 4;
    }

    if (hasDialogue || hasNarration) {
        suggestedMin = Math.max(suggestedMin, 2);
    }

    // Cap at reasonable limits
    suggestedMin = Math.min(Math.max(suggestedMin, 1), 9);
    suggestedMax = Math.min(Math.max(suggestedMax, suggestedMin), 9);

    const phaseSuggestion = `**Phase数量要求**：必须生成 ${suggestedMin}-${suggestedMax} 个 Phase。
    * 对于长镜头（>5秒），请务必体现“起承转合”结构，或分解细微动作/表情变化，切勿过少。`;

    prompt += `
## 任务要求
生成Shot Timeline规划。
${phaseSuggestion}

${PHASE_GENERATION_RULES}

## 输出格式
**只返回JSON，不要包含markdown代码块标记或其他文本**：
{
  "phaseCount": 数字,
  "phases": [
    {
      "startTime": 绝对秒数 (如 0.0),
      "endTime": 绝对秒数 (如 2.4),
      "label": "Phase标题 (中文, 如 'C01 - 角色登场')",
      "sceneDescription": "画面描述 (中文, 简洁具体, 如 '晨光透入，角色手握门把。')",
      "action": "动作描述 (中文, 简洁具体, 如 '缓慢推门，停顿片刻。')",
      "dialogue": "对白 (按需)",
      "narration": "旁白 (按需)",
      "description": "综合视觉描述 (中文, 整合动作镜头光影, 如 '镜头推进，聚焦手部动作，晨光营造期待感。')",
      "cameraInfo": "镜头参数 (如 '35mm, 缓慢推进')",
      "purpose": "目的 (中文)"
    }
  ],
  "reasoning": "规划简述 (中文)"
}`;

    return prompt;
}

/**
 * Build the AI prompt for Batch Shot Timeline generation
 */
export function buildBatchShotTimelinePrompt(inputs: ShotTimelineInput[]): string {
    let prompt = `你是一位专业的AI视频镜头时间轴规划专家。现在你需要批量为${inputs.length}个分镜生成Shot Timeline。
**核心要求：**
1. 返回一个JSON对象，包含 "timelines" 字段。
2. "timelines" 是一个Map，键是分镜索引（字符串 "0", "1", ...），值是对应的Shot Timeline Plan。
3. 每个Plan的格式与单独生成时一致。
4. **JSON格式必须严格合法**。

## 分镜列表

`;

    inputs.forEach((input, index) => {
        const {
            action, sceneDescription, emotion, mood, cameraMotion, cameraType, focalLength,
            startFrameDescription, dialogue, narration, duration, visualEnrichment, previousPanelContext
        } = input;

        prompt += `### 分镜 ${index} (时长: ${duration}s)\n`;
        prompt += `- 动作：${action}\n`;
        prompt += `- 场景：${sceneDescription || '未指定'}\n`;
        if (startFrameDescription) prompt += `- 首帧：${startFrameDescription}\n`;
        if (dialogue) prompt += `- 对白：${dialogue}\n`;
        prompt += `- 其它：情绪 ${emotion || '无'}, 运镜 ${cameraMotion || '无'}\n`;

        if (previousPanelContext) {
            prompt += `- 上一镜上下文：${previousPanelContext.action || ''}\n`;
        }
        prompt += `\n`;
    });

    prompt += `
## 输出格式示例
{
  "timelines": {
    "0": {
      "phaseCount": 2,
      "phases": [ ... ]
    },
    "1": { ... }
  }
}

${PHASE_GENERATION_RULES}

${PHASE_OUTPUT_STRUCTURE}

`;

    return prompt;
}
