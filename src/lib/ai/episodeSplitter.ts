/**
 * Episode Splitter - AI-powered story splitting into episodes
 * Analyzes long stories and generates EpisodeBriefs
 */

import {
    buildContentArray,
} from "./config";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "./safetySettings";
import { getTemplate, buildPrompt } from "./story/templateUtils";

export type SplitStrategy = 'plot_points' | 'even' | 'hybrid';

export interface EpisodeBriefOutput {
    episodeNumber: number;
    title: string;
    synopsis: string;
    goal: string;
    hook: string;
    cliffhanger: string;
    focusCharacters: string[];
    estimatedWordCount: number;
    confidence: number;
}

export interface AutoSplitOutput {
    episodes: EpisodeBriefOutput[];
    totalWords: number;
    avgWordsPerEpisode: number;
    splitMethod: 'ai';
}

/**
 * Split a long story into episode briefs using AI
 */
export async function splitStoryIntoEpisodes(
    storyText: string,
    options: {
        targetEpisodes?: number;
        targetDurationMinutes?: number;
        splitStrategy?: SplitStrategy;
        genre?: string;
    } = {}
): Promise<AutoSplitOutput> {
    const {
        targetEpisodes,
        targetDurationMinutes,
        splitStrategy = 'hybrid',
    } = options;

    // Estimate word count (Chinese characters)
    const totalWords = storyText.replace(/\s+/g, '').length;

    // Calculate suggested episode count if not provided
    let suggestedEpisodes = targetEpisodes;
    if (!suggestedEpisodes) {
        if (targetDurationMinutes) {
            // Assume ~100 Chinese characters per minute of video content
            const wordsPerEpisode = targetDurationMinutes * 100;
            suggestedEpisodes = Math.max(1, Math.ceil(totalWords / wordsPerEpisode));
        } else {
            // Default: ~2000 characters per episode
            suggestedEpisodes = Math.max(1, Math.ceil(totalWords / 2000));
        }
    }

    const strategyInstruction = buildStrategyInstruction(splitStrategy);

    const template = await getTemplate('episodeSplitter');
    const prompt = buildPrompt(template, {
        suggestedEpisodes: suggestedEpisodes.toString(),
        strategyInstruction: strategyInstruction,
        storyText: storyText
    });

    const parts = buildContentArray(prompt);
    const contents = [{ parts }];

    const response = await genAI.models.generateContent({
        model: getEffectiveModel("story_parse", "text"),
        contents,
        config: {
            responseMimeType: "application/json",
            safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
        },
    });

    const text = response.text || "";
    if (!text.trim()) {
        throw new Error("Failed to split story: Empty response from AI");
    }

    // Parse JSON response
    const parsed = JSON.parse(text) as { episodes: EpisodeBriefOutput[] };

    // Calculate average words per episode
    const avgWordsPerEpisode = parsed.episodes.length > 0
        ? Math.round(parsed.episodes.reduce((sum, ep) => sum + ep.estimatedWordCount, 0) / parsed.episodes.length)
        : 0;

    return {
        episodes: parsed.episodes,
        totalWords,
        avgWordsPerEpisode,
        splitMethod: 'ai',
    };
}

function buildStrategyInstruction(strategy: SplitStrategy): string {
    switch (strategy) {
        case 'plot_points':
            return `- 优先在剧情转折点、高潮点、悬念点处拆分
- 每集应该以一个重要的剧情节点开始或结束
- 确保每集都有足够的剧情张力`;
        case 'even':
            return `- 尽量平均分配内容到各集
- 确保每集篇幅相近
- 在自然段落或场景切换处拆分`;
        case 'hybrid':
        default:
            return `- 综合考虑剧情节点和篇幅平衡
- 优先在高潮点或转折点拆分，但避免篇幅差异过大
- 每集应有独立的小高潮和悬念`;
    }
}
