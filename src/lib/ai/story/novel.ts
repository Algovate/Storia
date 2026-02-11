import { ParsedChapter } from "./types";

/**
 * Regex patterns for identifying chapter headers
 * Supports:
 * - 第xx章 Title
 * - Chapter xx Title
 * - xx. Title
 * - 卷x Title
 */
const CHAPTER_PATTERNS = [
    // Matches "第xx章" followed by ANYTHING (even directly attached text)
    // This is aggressive but necessary for poorly formatted txts
    /^第[0-9一二三四五六七八九十百千]+[章卷回].*$/i,
    // Matches "Chapter xx" followed by ANYTHING
    /^Chapter\s+\d+.*$/i,
    // Matches "xx." followed by title
    /^\d+\.\s+.*$/,
    // Matches "卷xx"
    /^卷[0-9一二三四五六七八九十百千]+.*$/i,
    // Matches simple number followed by title commonly found in txts like "1 Title"
    /^\d+\s+.*$/,
    // Matches "Chapter One" etc
    /^Chapter\s+[a-zA-Z]+.*$/i,
    // Matches "Part X"
    /^Part\s+[0-9IVX]+.*$/i
];

/**
 * Parse raw novel text into structured chapters
 * @param rawText Full novel text
 * @returns Array of ParsedChapter
 */
export function parseNovelChapters(rawText: string): ParsedChapter[] {
    const lines = rawText.split(/\r?\n/);
    const chapters: ParsedChapter[] = [];

    let currentChapter: Partial<ParsedChapter> | null = null;
    let currentContent: string[] = [];
    let chapterStartLine = 0;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        const lineNumber = i + 1;

        // Check if line matches a chapter header
        const isHeader = CHAPTER_PATTERNS.some(pattern => pattern.test(line));

        if (isHeader) {
            // Close previous chapter
            if (currentChapter) {
                chapters.push({
                    ...currentChapter as ParsedChapter,
                    content: currentContent.join('\n'),
                    wordCount: currentContent.join('').length, // Simple char count
                    endLine: lineNumber - 1
                });
            }

            // Start new chapter
            currentChapter = {
                id: `ch_${Date.now()}_${chapters.length + 1}`,
                title: line,
                startLine: lineNumber
            };
            currentContent = [];
            chapterStartLine = lineNumber;
        } else {
            // If no chapter started yet, create a "Prologue" or "Preface" if content is substantial
            if (!currentChapter && line.length > 0) {
                currentChapter = {
                    id: `ch_${Date.now()}_0`,
                    title: "序章 / 前言",
                    startLine: lineNumber
                };
                chapterStartLine = lineNumber;
            }

            if (currentChapter) {
                currentContent.push(lines[i]); // Keep original line formatting (indentation etc)
            }
        }
    }


    // Close last chapter
    if (currentChapter) {
        chapters.push({
            ...currentChapter as ParsedChapter,
            content: currentContent.join('\n'),
            wordCount: currentContent.join('').length,
            endLine: lines.length
        });
    }

    return chapters;
}

// ============================================================================
// AI Arc Planning
// ============================================================================

import { unifiedAI as genAI } from "@/lib/ai/unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "@/lib/ai/safetySettings";
import { StoryArc, StoryKnowledgeBase } from "./types";

/**
 * Plan story arcs based on chapter summaries
 * @param chapters Array of parsed chapters
 * @param seriesTitle Title of the series/novel
 * @param storyBible Optional Knowledge Base for deeper context
 * @returns Array of StoryArc
 */
export async function planStoryArcs(
    chapters: ParsedChapter[],
    seriesTitle: string,
    storyBible?: StoryKnowledgeBase
): Promise<StoryArc[]> {
    if (chapters.length === 0) return [];

    let promptContext = "";

    if (storyBible && storyBible.chapterSummaries) {
        // Use high-level summaries from Knowledge Base (much more efficient and accurate)
        const summaryContext = chapters.map(ch => {
            const analysis = storyBible.chapterSummaries[ch.id];
            if (analysis) {
                return `Chapter ${ch.title} (ID: ${ch.id}):\nSummary: ${analysis.summary}\nKey Events: ${analysis.keyEvents.join(", ")}\n---\n`;
            } else {
                // Fallback if analysis missing for this chapter
                const preview = ch.content.slice(0, 300).replace(/\s+/g, ' ');
                return `Chapter ${ch.title} (ID: ${ch.id}):\nPreview: ${preview}...\n---\n`;
            }
        }).join("\n");

        promptContext = `
Series Context:
${storyBible.seriesSummary}

Chapter Summaries:
${summaryContext}
`;
    } else {
        // Fallback to legacy preview method
        // Prepare input for AI: List of chapters with brief content per chapter
        // Truncate content to avoid context limit, just enough for high-level planning
        promptContext = chapters.map(ch => {
            const preview = ch.content.slice(0, 500).replace(/\s+/g, ' ');
            return `Chapter ID: ${ch.id}\nTitle: ${ch.title}\nWord Count: ${ch.wordCount}\nPreview: ${preview}...\n---\n`;
        }).join('\n');
    }

    const prompt = `
You are a professional story editor for a TV series adaptation (Chinese market).
Your task is to analyze the structure of a novel and divide it into "Story Arcs" (Seasons or Major Volumes).

Novel Title: ${seriesTitle}
Total Chapters: ${chapters.length}

Content to Analyze:
${promptContext}

Instructions:
1. Group these chapters into logical "Story Arcs" based on narrative flow, major conflicts, and turning points.
2. Each Arc should contain a contiguous sequence of chapters.
3. Provide a clear Title and Description for each Arc in CHINESE.
4. Estimate how many TV episodes (approx 45 mins each) each Arc might need.

Output Format (JSON Array):
[
  {
    "id": "arc_1",
    "name": "Arc Title (Chinese)",
    "description": "Summary of this arc (Chinese)...",
    "chapterIds": ["ch_1", "ch_2", ...],
    "suggestedEpisodes": 8
  },
  ...
]
RETURN ONLY JSON.
`;

    const response = await genAI.models.generateContent({
        model: getEffectiveModel("story_parse"),
        contents: [{ parts: [{ text: prompt }] }],
        config: {
            responseMimeType: "application/json",
            safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
        },
    });

    const text = response.text || "";
    try {
        const arcs = JSON.parse(text) as StoryArc[];
        // Validate and cleanup IDs if necessary
        return arcs.map((arc, index) => ({
            ...arc,
            id: arc.id || `arc_${Date.now()}_${index}`,
            status: 'planned'
        }));
    } catch (e) {
        console.error("Failed to parse Arc Planning response", e);
        throw new Error("Failed to plan story arcs: Invalid JSON response");
    }
}
// ============================================================================
// AI Episode Planning from Arc
// ============================================================================

import { splitStoryIntoEpisodes, EpisodeBriefOutput } from "../episodeSplitter";

/**
 * Generate Episode Briefs for a specific Story Arc
 * @param arc The story arc to plan episodes for
 * @param relevantChapters The parsed chapters that belong to this arc
 * @returns Array of EpisodeBriefOutput
 */
/**
 * Generate Episode Briefs for a specific Story Arc
 * @param arc The story arc to plan episodes for
 * @param relevantChapters The parsed chapters that belong to this arc
 * @param storyBible Optional Knowledge Base
 * @returns Array of EpisodeBriefOutput
 */
export async function planEpisodesForArc(
    arc: StoryArc,
    relevantChapters: ParsedChapter[],
    storyBible?: StoryKnowledgeBase
): Promise<EpisodeBriefOutput[]> {
    if (relevantChapters.length === 0) return [];

    // 1. Construct the context from chapters
    // We retain the chapter structure in the text to help the AI
    const arcContent = relevantChapters.map(ch =>
        `Chapter ${ch.title} (ID: ${ch.id}):\n${ch.content}\n`
    ).join('\n\n');

    // 2. Build Context Header with Story Bible info
    let worldContext = "";
    if (storyBible) {
        const summaryContent = typeof storyBible.seriesSummary === 'string'
            ? storyBible.seriesSummary.slice(0, 500)
            : (storyBible.seriesSummary && typeof storyBible.seriesSummary === 'object'
                ? `${storyBible.seriesSummary.logline || ''}\n${storyBible.seriesSummary.synopsis || ''}`.slice(0, 500)
                : '');

        worldContext = `
[World Context:
Summary: ${summaryContent}...
Key Characters: ${storyBible.characters?.slice(0, 5).map(c => c.name).join(", ")}
]
`;
    }

    const contextHeader = `
[Context: 这是一个名为 "${arc.name}" 的剧情篇章。
Description: ${arc.description}。
Please split this specific content into approx ${arc.suggestedEpisodes} episodes.
Output Title, Synopsis, Goal, Hook, Cliffhanger in CHINESE.]
${worldContext}
`;

    const fullText = contextHeader + arcContent;

    // 3. Use the existing splitter logic with Refinement Enabled
    const result = await splitStoryIntoEpisodes(fullText, {
        targetEpisodes: arc.suggestedEpisodes,
        splitStrategy: 'hybrid',
        enableRefinement: true // Enable the recursive critique-refine loop
    });

    return result.episodes;
}
