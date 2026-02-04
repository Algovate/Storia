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

export interface StoryExpansionContext {
    series: SeriesContextForExpansion;
    brief: EpisodeBriefForExpansion;
    characters: CharacterForExpansion[];
    locations: LocationForExpansion[];
    items?: ItemForExpansion[];
    previousEpisodeSummary?: string;
    targetWordCount?: number;
}

export interface StoryExpansionResult {
    rawText: string;
    wordCount: number;
    estimatedDuration: number; // in seconds
    generatedAt: Date;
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
        model: getEffectiveModel("story_generation", "text"),
        contents,
        config: {
            temperature: 0.7,
            safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
        },
    });

    const rawText = response.text || "";

    if (!rawText.trim()) {
        throw new Error("Failed to expand story: Empty response from AI");
    }

    // Calculate metrics
    const wordCount = rawText.replace(/\s+/g, '').length; // Chinese characters
    // Estimate ~100 characters per minute for Chinese content
    const estimatedDuration = Math.round((wordCount / 100) * 60);

    return {
        rawText: rawText.trim(),
        wordCount,
        estimatedDuration,
        generatedAt: new Date(),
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
        targetWordCount = 1000,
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

    const prompt = `你是一位专业编剧，擅长将剧集梗概扩展为完整的故事剧本。

# 系列设定

**系列名称**: ${series.name}
${series.description ? `**系列简介**: ${series.description}` : ''}
${series.stylePreset ? `**视觉风格**: ${series.stylePreset}` : ''}
${series.toneGuideline ? `**基调指导**: ${series.toneGuideline}` : ''}

${terminologySection}

# 资源库

${characterSection}

${locationSection}

${itemSection}

${previousContextSection}

# 任务说明

请将以下剧集梗概扩展为一个完整的故事剧本（目标字数: ${targetWordCount}字左右）：

## 第 ${brief.episodeNumber} 集${brief.title ? `：${brief.title}` : ''}

**核心剧情**:
${brief.synopsis}

${brief.goal ? `**叙事目标**: ${brief.goal}` : ''}

${brief.hook ? `**开场钩子**: ${brief.hook}` : ''}

${brief.cliffhanger ? `**结尾悬念**: ${brief.cliffhanger}` : ''}

# 创作要求

1. **结构完整**: 确保故事有清晰的开头、发展、高潮、结局
2. **利用资源库**: 优先使用上述角色库、场景库中的元素，保持系列一致性
3. **丰富细节**: 添加生动的对话、具体的动作描述、环境细节
4. **视觉化描述**: 让场景和动作具有画面感，便于后续分镜生成
5. **保持风格**: 遵循系列的视觉风格和基调指导${series.terminology ? '\n6. **术语规范**: 使用指定的术语，避免使用禁用词汇' : ''}
${brief.episodeNumber > 1 ? '\n7. **自然衔接**: 与前集内容自然衔接，但本集应有独立的故事完整性' : '\n7. **清晰开场**: 作为系列首集，需清晰建立世界观和主要角色'}

# 输出格式

直接输出故事剧本，使用自然的叙事文本。包含：
- 场景描述（时间、地点、氛围）
- 角色动作和表情
- 对话（使用标准格式："角色名：对话内容"）
- 适当的段落分隔

**不要**输出其他解释、标题或格式标记，直接开始讲故事。`;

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
        model: getEffectiveModel("story_generation", "text"),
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
