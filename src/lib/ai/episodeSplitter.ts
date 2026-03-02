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
        enableRefinement?: boolean;
    } = {}
): Promise<AutoSplitOutput> {
    const {
        targetEpisodes,
        targetDurationMinutes,
        splitStrategy = 'hybrid',
    } = options;

    const TOTAL_WORDS = storyText.replace(/\s+/g, '').length;

    // Estimate word count (Chinese characters)
    const totalWords = TOTAL_WORDS;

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
        model: getEffectiveModel("story_parse"),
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

    // ============================================================================
    // Refinement Loop (Recursive Episode Generator)
    // ============================================================================
    // Check if refinement is enabled (default false for now to save tokens unless requested)
    if (options.enableRefinement && parsed.episodes.length > 0) {
        try {
            console.log("Starting episode refinement loop...");
            const critique = await critiqueEpisodes(parsed.episodes, storyText, suggestedEpisodes);

            if (critique.score < 8) { // Threshold for refinement
                console.log(`Refining episodes (Score: ${critique.score})...`);
                const refined = await refineEpisodes(parsed.episodes, critique, storyText);
                if (refined && refined.length > 0) {
                    parsed.episodes = refined;
                }
            } else {
                console.log(`Episodes accepted (Score: ${critique.score}).`);
            }
        } catch (error) {
            console.error("Refinement failed, using original draft:", error);
        }
    }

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

// ============================================================================
// Helper Functions for Refinement
// ============================================================================

interface EpisodeCritique {
    score: number; // 0-10
    strengths: string[];
    weaknesses: string[];
    suggestions: string;
}

async function critiqueEpisodes(
    episodes: EpisodeBriefOutput[],
    storyText: string,
    targetEpisodes: number
): Promise<EpisodeCritique> {
    const prompt = `
You are a strict story editor. Evaluate the following Episode Breakdown for a TV series adaptation against the original story.

Original Story (Context):
${storyText.slice(0, 5000)}... (truncated)

Proposed Episodes:
${JSON.stringify(episodes, null, 2)}

Target Episode Count: ${targetEpisodes}

Evaluation Criteria:
1. Pacing: Is the story moving too fast or too slow?
2. Cliffhangers: Does each episode end on a compelling hook?
3. Completeness: Are major plot points missing?
4. Format: Are valid Chinese titles and synopses provided?

Output JSON:
{
  "score": 7, // 0-10
  "strengths": ["...", "..."],
  "weaknesses": ["...", "..."],
  "suggestions": "Detailed instructions on how to improve the split..."
}
`;

    const response = await genAI.models.generateContent({
        model: getEffectiveModel("story_parse"),
        contents: [{ parts: [{ text: prompt }] }],
        config: { responseMimeType: "application/json" }
    });

    return JSON.parse(response.text || "{}") as EpisodeCritique;
}

async function refineEpisodes(
    currentEpisodes: EpisodeBriefOutput[],
    critique: EpisodeCritique,
    storyText: string
): Promise<EpisodeBriefOutput[]> {
    const prompt = `
You are a professional screenwriter. Improve the Episode Breakdown based on the editor's critique.

Critique:
Score: ${critique.score}/10
Weaknesses: ${critique.weaknesses.join(", ")}
Suggestions: ${critique.suggestions}

Original Story:
${storyText.slice(0, 5000)}...

Current Draft:
${JSON.stringify(currentEpisodes)}

Task:
Rewrite the episode breakdown to address the critique. 
- Adjust split points if needed.
- Improve Titles (Chinese), Synopses, and Hooks.
- Ensure format matches the original JSON structure.

Output JSON:
{
  "episodes": [ ... ]
}
`;

    const response = await genAI.models.generateContent({
        model: getEffectiveModel("story_parse"), // Use a strong model for refinement
        contents: [{ parts: [{ text: prompt }] }],
        config: { responseMimeType: "application/json" }
    });

    const result = JSON.parse(response.text || "{}");
    return result.episodes as EpisodeBriefOutput[];
}
