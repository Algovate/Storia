/**
 * Story Expander - AI-powered expansion of EpisodeBrief to full Story
 * 
 * This module takes a brief episode synopsis and expands it into a complete,
 * production-ready story script with proper narrative structure.
 */

import { buildContentArray } from "./config";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "./safetySettings";

// ============================================================================
// Types
// ============================================================================

export interface SeriesContextForExpansion {
    name: string;
    description?: string;
    stylePreset?: string;
    toneGuideline?: string;
    terminology?: Record<string, any>;
}

export interface CharacterForExpansion {
    name: string;
    description: string;
    appearance?: string;
    clothing?: string;
    personality?: string;
    gender?: string;
}

export interface LocationForExpansion {
    name: string;
    description: string;
    setting?: string;
    mood?: string;
}

export interface ItemForExpansion {
    name: string;
    description: string;
    category?: string;
}

export interface EpisodeBriefForExpansion {
    episodeNumber: number;
    title?: string;
    synopsis: string;
    goal?: string;
    hook?: string;
    cliffhanger?: string;
    focusCharacters?: string[];
}

export interface ArcForExpansion {
    id: string;
    name: string;
    description?: string;
}

export interface ChapterForExpansion {
    id: string;
    title: string;
    summary: string;
}

export interface StoryExpansionContext {
    series: SeriesContextForExpansion;
    brief: EpisodeBriefForExpansion;
    characters: CharacterForExpansion[];
    locations: LocationForExpansion[];
    items?: ItemForExpansion[];
    previousEpisodeSummary?: string;
    targetWordCount?: number;
    arc?: ArcForExpansion;
    chapters?: ChapterForExpansion[];
    customInstructions?: string;
}

export interface StoryExpansionResult {
    rawText: string; // The script content ONLY
    wordCount: number;
    estimatedDuration: number; // in seconds
    generatedAt: Date;
    analysis?: {
        hook: string;
        cliffhanger: string;
        highPoints: string[];
    };
}

// ============================================================================
// Main Expansion Function
// ============================================================================

/**
 * Expand an EpisodeBrief into a complete story script
 */
export async function expandBriefToStory(
    context: StoryExpansionContext
): Promise<StoryExpansionResult> {
    const prompt = buildExpansionPrompt(context);

    const parts = buildContentArray(prompt);
    const contents = [{ parts }];

    const response = await genAI.models.generateContent({
        model: getEffectiveModel("story_generation"),
        contents,
        config: {
            temperature: 0.7,
            safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
        },
    });

    const fullText = response.text || "";

    if (!fullText.trim()) {
        throw new Error("Failed to expand story: Empty response from AI");
    }

    // Parse separation of script and analysis
    let rawText = fullText;
    let analysis = undefined;

    const analysisStartMarker = "===== NARRATIVE_ANALYSIS_JSON_START =====";
    const analysisEndMarker = "===== NARRATIVE_ANALYSIS_JSON_END =====";

    const startIndex = fullText.indexOf(analysisStartMarker);
    const endIndex = fullText.lastIndexOf(analysisEndMarker);

    if (startIndex !== -1 && endIndex !== -1) {
        // Extract script
        rawText = fullText.substring(0, startIndex).trim();

        // Extract breakdown
        try {
            const jsonStr = fullText.substring(startIndex + analysisStartMarker.length, endIndex).trim();
            // Handle potential markdown code blocks in JSON area if AI added them
            const cleanJsonStr = jsonStr.replace(/```json/g, "").replace(/```/g, "").trim();
            analysis = JSON.parse(cleanJsonStr);
        } catch (e) {
            console.warn("Failed to parse narrative analysis JSON:", e);
        }
    }

    // Calculate metrics
    const wordCount = rawText.replace(/\s+/g, '').length; // Chinese characters
    // Estimate ~220 characters per minute for standard speech/video pace
    // This is more realistic for short videos (dialogue + action)
    const estimatedDuration = Math.round((wordCount / 220) * 60);

    return {
        rawText: rawText.trim(),
        wordCount,
        estimatedDuration,
        generatedAt: new Date(),
        analysis,
    };
}

// ============================================================================
// Prompt Building
// ============================================================================

function buildExpansionPrompt(context: StoryExpansionContext): string {
    const {
        series,
        brief,
        characters,
        locations,
        items = [],
        previousEpisodeSummary,
        targetWordCount = 800,
        arc,
        chapters = [],
        customInstructions,
    } = context;

    // Build character reference
    const characterSection = buildCharacterSection(characters, brief.focusCharacters);

    // Build location reference
    const locationSection = buildLocationSection(locations);

    // Build item reference
    const itemSection = items.length > 0 ? buildItemSection(items) : "";

    // Build terminology reference
    const terminologySection = series.terminology ? buildTerminologySection(series.terminology) : "";

    // Build previous episode context
    const previousContextSection = previousEpisodeSummary && brief.episodeNumber > 1
        ? buildPreviousContextSection(previousEpisodeSummary)
        : "";

    const arcSection = arc ? buildArcSection(arc) : "";
    const chapterSection = chapters.length > 0 ? buildChapterSection(chapters) : "";
    const customInstructionsSection = customInstructions?.trim()
        ? buildCustomInstructionsSection(customInstructions)
        : "";

    const prompt = `你是一位专业影视编剧，擅长创作画面感强、节奏紧凑的短剧剧本。你的任务是将简短的梗概扩展为一份制作级别的**拍摄剧本**。

# 系列设定

**系列名称**: ${series.name}
${series.description ? `**系列简介**: ${series.description}` : ''}
${series.stylePreset ? `**视觉风格**: ${series.stylePreset}` : ''}
${series.toneGuideline ? `**基调指导**: ${series.toneGuideline}` : ''}

${terminologySection}

# 资源库 (创作时请务必使用)

${characterSection}

${locationSection}

${itemSection}

${previousContextSection}
${arcSection}
${chapterSection}
${customInstructionsSection}

# 任务说明

请将以下第 ${brief.episodeNumber} 集的梗概扩展为完整剧本（目标字数: ${targetWordCount}字以上）：

## ${brief.title || `第 ${brief.episodeNumber} 集`}

**核心剧情**:
${brief.synopsis}

${brief.goal ? `**本集目标**: ${brief.goal}` : ''}
${brief.hook ? `**开场钩子**: ${brief.hook}` : ''}
${brief.cliffhanger ? `**结尾悬念**: ${brief.cliffhanger}` : ''}

# 创作要求 (至关重要)

1.  **极度细化**: 不要写流水账！将每一个情节都拆解为具体的**场景(Scene)**。
2.  **画面先行**: 详细描写环境、光影、人物微表情、肢体动作。不仅要写"他做了一顿饭"，而是写"他熟练地将青菜倒入油锅，火苗窜起半米高..."。
3.  **丰富对白**: 哪怕是独角戏，也要通过自言自语或心理旁白表现。多人场景必须有来有回的对话，展现人物性格。
4.  **视听结合**: 在描述中融合声音（环境音、音效）和镜头运动暗示。
5.  **资源一致性**: 严格使用资源库中定义的角色外貌、性格和场景特征。

# 输出格式

请直接输出剧本正文，不要包含任何前言后语。推荐格式：

角色B："对白内容..."
（动作描写...）

在剧本结束后，请务必添加以下格式的结构化分析数据（不要包含在剧本正文中，而是放在最后）：

===== NARRATIVE_ANALYSIS_JSON_START =====
{
  "hook": "这里填写剧本中的具体开场钩子（一句话）",
  "cliffhanger": "这里填写剧本末尾的具体卡点/悬念（一句话）",
  "highPoints": [
    "爽点1：例如主角反击时刻",
    "爽点2：例如真相揭露时刻"
  ]
}
===== NARRATIVE_ANALYSIS_JSON_END =====

**现在，请开始你的创作：**`;

    return prompt;
}

function buildCharacterSection(
    characters: CharacterForExpansion[],
    focusCharacters?: string[]
): string {
    if (characters.length === 0) {
        return "**角色库**: 无预设角色";
    }

    const focusSet = new Set(focusCharacters || []);
    const sortedCharacters = characters.sort((a, b) => {
        const aFocus = focusSet.has(a.name) ? 0 : 1;
        const bFocus = focusSet.has(b.name) ? 0 : 1;
        return aFocus - bFocus;
    });

    const characterList = sortedCharacters.map(char => {
        const isFocus = focusSet.has(char.name);
        const marker = isFocus ? '⭐' : '•';

        let desc = `${marker} **${char.name}**`;
        if (char.description) desc += `: ${char.description}`;
        if (char.appearance) desc += `\n  - 外貌: ${char.appearance}`;
        if (char.clothing) desc += `\n  - 服装: ${char.clothing}`;
        if (char.personality) desc += `\n  - 性格: ${char.personality}`;

        return desc;
    }).join('\n\n');

    return `## 角色库\n\n${characterList}`;
}

function buildLocationSection(locations: LocationForExpansion[]): string {
    if (locations.length === 0) {
        return "**场景库**: 无预设场景";
    }

    const locationList = locations.map(loc => {
        let desc = `• **${loc.name}**`;
        if (loc.description) desc += `: ${loc.description}`;
        if (loc.setting) desc += `\n  - 环境: ${loc.setting}`;
        if (loc.mood) desc += `\n  - 氛围: ${loc.mood}`;

        return desc;
    }).join('\n\n');

    return `## 场景库\n\n${locationList}`;
}

function buildItemSection(items: ItemForExpansion[]): string {
    const itemList = items.map(item => {
        let desc = `• **${item.name}**`;
        if (item.description) desc += `: ${item.description}`;
        if (item.category) desc += ` (${item.category})`;

        return desc;
    }).join('\n');

    return `## 道具库\n\n${itemList}`;
}

function buildTerminologySection(terminology: Record<string, any>): string {
    const { glossary, bannedWords, preferredTerms } = terminology;

    let section = "\n# 术语规范\n";

    if (glossary && Array.isArray(glossary) && glossary.length > 0) {
        section += "\n**术语表**:\n";
        section += glossary.map((entry: any) =>
            `• ${entry.term}: ${entry.meaning}`
        ).join('\n');
    }

    if (bannedWords && Array.isArray(bannedWords) && bannedWords.length > 0) {
        section += "\n\n**禁用词汇**: " + bannedWords.join('、');
    }

    if (preferredTerms && Array.isArray(preferredTerms) && preferredTerms.length > 0) {
        section += "\n\n**推荐用语**: " + preferredTerms.join('、');
    }

    return section;
}

function buildPreviousContextSection(previousSummary: string): string {
    return `\n# 前情回顾

${previousSummary}

**注意**: 本集应自然延续上述情节，但避免简单重复，要有新的故事发展。
`;
}

function buildArcSection(arc: ArcForExpansion): string {
    return `\n# 所属剧情弧

**剧情弧名称**: ${arc.name}
${arc.description ? `**剧情弧说明**: ${arc.description}` : ""}
`;
}

function buildChapterSection(chapters: ChapterForExpansion[]): string {
    const chapterList = chapters
        .map((chapter, index) => {
            return `${index + 1}. **${chapter.title}**（${chapter.id}）\n   - 要点: ${chapter.summary}`;
        })
        .join("\n");

    return `\n# 所属小说章节（扩写依据）

请优先参考以下章节脉络进行展开，避免偏离原著事件顺序和人物关系：

${chapterList}
`;
}

function buildCustomInstructionsSection(customInstructions: string): string {
    return `\n# 额外创作要求（用户指定）

${customInstructions}
`;
}

// ============================================================================
// Helper: Generate Previous Episode Summary
// ============================================================================

/**
 * Generate a concise summary of a previous episode's story
 * Useful for providing context when expanding the next episode
 */
export async function generateEpisodeSummary(
    storyText: string,
    maxLength: number = 200
): Promise<string> {
    const prompt = `请为以下故事生成一个简洁的摘要（不超过${maxLength}字）：

${storyText}

要求：
1. 抓住核心剧情要点
2. 提及主要角色和关键事件
3. 简洁明了，便于作为下一集创作的上下文参考`;

    const parts = buildContentArray(prompt);
    const contents = [{ parts }];

    const response = await genAI.models.generateContent({
        model: getEffectiveModel("story_generation"),
        contents,
        config: {
            temperature: 0.5,
            safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
        },
    });

    const summary = response.text || "";
    if (!summary.trim()) {
        throw new Error("Failed to generate episode summary: Empty response");
    }

    return summary.trim();
}
