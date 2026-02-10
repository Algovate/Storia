import { unifiedAI as genAI } from "@/lib/ai/unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "@/lib/ai/safetySettings";
import { ParsedChapter, ChapterAnalysis, AnalyzedCharacter, WorldRule, StoryKnowledgeBase } from "./types";

/**
 * AI-powered analyzer for story content
 * Handles chapter summarization, entity extraction, and knowledge base construction
 */
export class StoryAnalyzer {
    private model = getEffectiveModel("story_parse");

    /**
     * Analyze a single chapter to extract summary and key elements
     */
    async analyzeChapter(chapter: ParsedChapter): Promise<ChapterAnalysis> {
        // Limit context if too large, though we want deep analysis
        // For very large chapters, we might need internal chunking, but assuming typical web novel chapter size (3k-10k chars)
        const content = chapter.content.slice(0, 15000);

        const prompt = `
You are an expert literary analyst specializing in Chinese web novels.
Analyze the following chapter content and extract key information.

Chapter Title: ${chapter.title}
Content:
${content}

Instructions:
1. Summarize the chapter in detail (300-500 words), focusing on plot progression, character development, and key reveals.
2. List all characters present in this chapter.
3. List major plot points (key events).
4. Identify locations visited.
5. Determine the pacing (slow, moderate, fast) and mood.

Output JSON format:
{
  "summary": "Detailed summary...",
  "charactersPresent": ["Name 1", "Name 2"],
  "keyEvents": ["Event 1", "Event 2"],
  "locations": ["Location 1"],
  "timeframe": "e.g. Day 2 afternoon",
  "pacing": "moderate",
  "mood": "Tense"
}
RETURN ONLY JSON.
`;

        try {
            const response = await genAI.models.generateContent({
                model: this.model,
                contents: [{ parts: [{ text: prompt }] }],
                config: {
                    responseMimeType: "application/json",
                    safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
                },
            });

            const text = response.text || "{}";
            const result = JSON.parse(text);

            return {
                id: chapter.id,
                title: chapter.title,
                summary: result.summary || "",
                charactersPresent: result.charactersPresent || [],
                keyEvents: result.keyEvents || [],
                locations: result.locations || [],
                timeframe: result.timeframe,
                pacing: result.pacing,
                mood: result.mood
            };
        } catch (error) {
            console.error(`Failed to analyze chapter ${chapter.title}:`, error);
            // Return empty analysis on failure to allow pipeline to continue
            return {
                id: chapter.id,
                title: chapter.title,
                summary: "Analysis failed.",
                charactersPresent: [],
                keyEvents: [],
                locations: []
            };
        }
    }

    /**
     * Build the initial knowledge base from a set of analyzed chapters
     * This aggregates character info and world rules
     */
    async buildKnowledgeBase(
        chapters: ParsedChapter[],
        analyses: Record<string, ChapterAnalysis>
    ): Promise<StoryKnowledgeBase> {

        // 1. Aggregate summaries to generate Series Summary
        const allSummaries = Object.values(analyses)
            .sort((a, b) => {
                // Heuristic sort by ID or just logic order. 
                // Assuming chapters array order is correct, we can map using that.
                const idxA = chapters.findIndex(c => c.id === a.id);
                const idxB = chapters.findIndex(c => c.id === b.id);
                return idxA - idxB;
            })
            .map(a => `Chapter ${a.title}: ${a.summary}`)
            .join('\n\n');

        const kbPrompt = `
You are a series bible creator. Based on the following chapter summaries, create a comprehensive "Series Bible".

Chapter Summaries:
${allSummaries.slice(0, 50000)} 
(Truncated if too long)

Instructions:
1. Write a Series Summary (Logline + Synopsis).
2. Extract detailed Character Profiles for major characters found in the summaries.
   - Infer details like gender, age, role, personality from the plot events.
3. Extract World Rules (Magic system, technology, hierarchy, etc.).

Output JSON:
{
  "seriesSummary": "...",
  "characters": [
    { "name": "...", "description": "...", "role": "Protagonist", "features": "..." }
  ],
  "worldRules": [
    { "name": "Cultivation System", "description": "...", "category": "magic" }
  ]
}
`;

        try {
            const response = await genAI.models.generateContent({
                model: this.model,
                contents: [{ parts: [{ text: kbPrompt }] }],
                config: {
                    responseMimeType: "application/json",
                    safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
                },
            });

            const text = response.text || "{}";
            const result = JSON.parse(text);

            // Map result to strong types
            const characters: AnalyzedCharacter[] = (result.characters || []).map((c: any) => ({
                name: c.name,
                description: c.description || "",
                appearance: c.features || "",
                clothing: "", // Inferred or empty
                colors: "",
                gender: "Unknown", // AI might not output strict enum
                ageRange: "Unknown",
                storyRole: c.role,
                personality: ""
            }));

            const worldRules: WorldRule[] = (result.worldRules || []).map((r: any) => ({
                name: r.name,
                description: r.description,
                category: r.category || 'other'
            }));

            return {
                seriesSummary: result.seriesSummary || "",
                characters,
                worldRules,
                chapterSummaries: analyses,
                updatedAt: new Date().toISOString()
            };

        } catch (error) {
            console.error("Failed to build knowledge base:", error);
            return {
                seriesSummary: "Failed to generate summary.",
                characters: [],
                worldRules: [],
                chapterSummaries: analyses,
                updatedAt: new Date().toISOString()
            };
        }
    }
}
