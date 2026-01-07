/**
 * Episode Splitter - AI-powered story splitting into episodes
 * Analyzes long stories and generates EpisodeBriefs
 */

import {
    buildContentArray,
} from "../geminiConfig";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { HarmCategory, HarmBlockThreshold } from "@google/genai";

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

    const prompt = `你是一位专业的剧本策划师，擅长将长篇故事拆分为多集剧集。
你的任务是分析输入的故事文本，将其合理拆分为 ${suggestedEpisodes} 集左右的剧集规划。

拆分原则：
${strategyInstruction}

对于每集，你需要提供：
1. episodeNumber: 集数序号
2. title: 本集标题（简洁有力，体现本集核心）
3. synopsis: 本集剧情概要（100-200字，包含主要事件）
4. goal: 本集叙事目标（本集需要完成什么）
5. hook: 开场钩子（如何吸引观众继续观看）
6. cliffhanger: 结尾悬念（如何留住观众期待下一集）
7. focusCharacters: 本集主要出场角色列表
8. estimatedWordCount: 本集预估字数
9. confidence: 拆分置信度（0-1，表示这个拆分点的合理程度）

注意事项：
- Hook 和 Cliffhanger 需要包含具体的"问题/悬念/转折"
- 避免每集结构过于相似
- 确保故事线在各集之间保持连贯
- 每集应有相对独立的叙事弧线

请以 JSON 格式返回，结构为：
{
    "episodes": [
        {
            "episodeNumber": 1,
            "title": "...",
            "synopsis": "...",
            "goal": "...",
            "hook": "...",
            "cliffhanger": "...",
            "focusCharacters": ["角色A", "角色B"],
            "estimatedWordCount": 3000,
            "confidence": 0.85
        }
    ]
}

请分析以下故事文本并拆分为剧集：

${storyText}`;

    const parts = buildContentArray(prompt);
    const contents = [{ parts }];

    const response = await genAI.models.generateContent({
        model: getEffectiveModel("story_parse", "text"),
        contents,
        config: {
            responseMimeType: "application/json",
            safetySettings: [
                { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            ],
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

