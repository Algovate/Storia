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
你是一位精通中国网络小说的文学分析专家。
请分析以下章节内容并提取关键信息。

章节标题: ${chapter.title}
内容:
${content}

指令:
1. 详细总结本章内容（300-500字），重点关注情节推进、角色发展和关键信息揭示。
2. 列出本章出现的所有角色。
3. 列出主要情节及其关键事件。
4. 识别出现的地点。
5. 确定节奏（slow/moderate/fast）和氛围。

输出 JSON 格式（请务必使用中文填写内容，key 保持英文）:
{
  "summary": "详细的中文章节总结...",
  "charactersPresent": ["角色名1", "角色名2"],
  "keyEvents": ["事件1", "事件2"],
  "locations": ["地点1"],
  "timeframe": "例如：第二天下午",
  "pacing": "moderate",
  "mood": "紧张"
}
只返回 JSON。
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

            let text = response.text || "";

            if (!text || text === "{}") {
                console.warn(`No text in response for chapter ${chapter.title} (possibly safety block).`);
            }

            // Clean up markdown code blocks if present
            text = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

            console.log(`Analyzing chapter ${chapter.title} - AI Response length: ${text.length}`);

            let result;
            try {
                result = JSON.parse(text);
            } catch (e) {
                console.error(`JSON Parse Error for chapter ${chapter.title}. Raw text:`, text);
                // Do not throw
            }

            if (!result) {
                const isSafety = text.includes("Safety") || text.includes("SAFETY");
                return {
                    id: chapter.id,
                    title: chapter.title,
                    summary: isSafety ? "Skipped: Content blocked by AI safety filter." : "Analysis failed.",
                    charactersPresent: [],
                    keyEvents: [],
                    locations: [],
                    timeframe: "Unknown",
                    pacing: undefined,
                    mood: "Unknown"
                };
            }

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
     * Batch analyze multiple chapters in a single API call
     * Reduces API calls significantly while maintaining quality
     * @param chapters Array of chapters to analyze (recommended 2-5 chapters per batch)
     * @returns Array of analysis results with error tracking
     */
    async analyzeChaptersBatch(
        chapters: ParsedChapter[]
    ): Promise<Array<{ chapterId: string; analysis: ChapterAnalysis; error?: string }>> {
        // Edge case: 1-2 chapters - not worth batching overhead
        if (chapters.length <= 2) {
            return await Promise.all(
                chapters.map(async ch => ({
                    chapterId: ch.id,
                    analysis: await this.analyzeChapter(ch)
                }))
            );
        }

        const prompt = this.buildBatchAnalysisPrompt(chapters);

        try {
            const response = await genAI.models.generateContent({
                model: this.model,
                contents: [{ parts: [{ text: prompt }] }],
                config: {
                    responseMimeType: "application/json",
                    safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
                },
            });

            const text = this.cleanJsonResponse(response.text || "[]");
            console.log(`Batch analysis response length: ${text.length}`);

            const rawResults = JSON.parse(text) as any[];
            return this.validateAndMapBatchResults(chapters, rawResults);

        } catch (error) {
            console.error("Batch analysis failed:", error);
            return await this.handleBatchAnalysisFailure(chapters);
        }
    }

    // ============================================================================
    // Private Helper Methods
    // ============================================================================

    /**
     * Clean JSON response by removing markdown code blocks
     */
    private cleanJsonResponse(text: string): string {
        return text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    }

    /**
     * Create empty analysis for failed chapter
     */
    private createEmptyAnalysis(
        chapter: ParsedChapter,
        errorMsg: string
    ): { chapterId: string; analysis: ChapterAnalysis; error: string } {
        return {
            chapterId: chapter.id,
            analysis: {
                id: chapter.id,
                title: chapter.title,
                summary: errorMsg,
                charactersPresent: [],
                keyEvents: [],
                locations: []
            },
            error: errorMsg
        };
    }

    /**
     * Build prompt for batch chapter analysis
     */
    private buildBatchAnalysisPrompt(chapters: ParsedChapter[]): string {
        const chaptersContext = chapters.map((ch, idx) => {
            const content = ch.content.slice(0, 10000);
            return `
=== 章节 ${idx + 1} ===
ID: ${ch.id}
标题: ${ch.title}
内容:
${content}
${content.length >= 10000 ? '...(内容已截断)' : ''}
`;
        }).join('\n\n');

        return `
你是一位精通中国网络小说的文学分析专家。
请分析以下 ${chapters.length} 个章节，为每个章节提取关键信息。

${chaptersContext}

指令：
对每个章节，分析并提取：
1. 详细总结本章内容（300-500字），重点关注情节推进、角色发展和关键信息揭示。
2. 列出本章出现的所有角色。
3. 列出主要情节及其关键事件。
4. 识别出现的地点。
5. 确定节奏（slow/moderate/fast）和氛围。

输出 JSON 数组格式（请务必使用中文填写内容，key 保持英文）：
[
  {
    "chapterId": "第一个章节的ID（必须完全匹配）",
    "summary": "详细的中文章节总结...",
    "charactersPresent": ["角色名1", "角色名2"],
    "keyEvents": ["事件1", "事件2"],
    "locations": ["地点1"],
    "timeframe": "例如：第二天下午",
    "pacing": "moderate",
    "mood": "紧张"
  }
]

重要要求：
- 必须返回所有 ${chapters.length} 个章节的分析结果
- chapterId 必须严格匹配我提供的ID（${chapters.map(c => c.id).join(', ')}）
- 数组顺序必须与章节顺序一致
- 只返回JSON数组，不要其他内容
`;
    }

    /**
     * Validate and map batch results to chapter analyses
     */
    private validateAndMapBatchResults(
        chapters: ParsedChapter[],
        rawResults: any[]
    ): Array<{ chapterId: string; analysis: ChapterAnalysis; error?: string }> {
        console.log(`Batch analysis response: ${rawResults.length} results received`);

        const results = chapters.map(chapter => {
            const raw = rawResults.find(r => r.chapterId === chapter.id);

            if (!raw) {
                console.warn(`Missing analysis for chapter ${chapter.id} in batch result`);
                return this.createEmptyAnalysis(chapter, "Missing from batch result");
            }

            return {
                chapterId: chapter.id,
                analysis: {
                    id: chapter.id,
                    title: chapter.title,
                    summary: raw.summary || "",
                    charactersPresent: raw.charactersPresent || [],
                    keyEvents: raw.keyEvents || [],
                    locations: raw.locations || [],
                    timeframe: raw.timeframe,
                    pacing: raw.pacing,
                    mood: raw.mood
                },
                error: undefined as string | undefined
            };
        });

        // Log incomplete results
        const errorCount = results.filter(r => r.error).length;
        if (errorCount > 0) {
            console.warn(`Batch analysis incomplete: ${errorCount}/${chapters.length} chapters missing`);
        }

        return results;
    }

    /**
     * Handle batch analysis failure with individual fallback
     */
    private async handleBatchAnalysisFailure(
        chapters: ParsedChapter[]
    ): Promise<Array<{ chapterId: string; analysis: ChapterAnalysis; error?: string }>> {
        console.log(`Falling back to individual chapter analysis for ${chapters.length} chapters...`);

        try {
            const results = await Promise.all(
                chapters.map(async ch => ({
                    chapterId: ch.id,
                    analysis: await this.analyzeChapter(ch),
                    error: "Batch failed, used individual fallback"
                }))
            );
            return results;
        } catch (fallbackError) {
            console.error("Individual fallback also failed:", fallbackError);

            // Last resort: return empty analyses
            return chapters.map(ch =>
                this.createEmptyAnalysis(ch, "All analysis attempts failed")
            );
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
你是一位系列小说设定集（Series Bible）的创作者。基于以下章节摘要，创建一个全面的“系列设定集”。

章节摘要:
${allSummaries.slice(0, 50000)} 
(如果太长已截断)

指令:
1. 撰写系列概要（Logline + 故事大纲）。
2. 提取摘要中发现的主要角色的详细档案。
   - 根据情节事件推断性别、年龄、角色定位、性格等细节。
3. 提取世界观规则（魔法系统、科技、等级制度等）。
4. 分析核心主题（Central Theme）和反复出现的母题（Thematic Motifs）。
5. 定义叙事规则（Narrative Rules）和基调光谱（Tone Spectrum）。

输出 JSON（请务必使用中文填写内容，key 保持英文）:
{
  "seriesSummary": { "logline": "一句话梗概", "synopsis": "详细大纲" },
  "characters": [
    { "name": "...", "description": "...", "role": "主角", "features": "..." }
  ],
  "worldRules": [
    { "name": "修炼体系", "description": "...", "category": "magic" }
  ],
  "themes": {
    "central": "核心主题（如：爱与牺牲）",
    "motifs": ["母题1（如：镜子）", "母题2（如：雨）"]
  },
  "narrative": {
    "rules": "叙事规则（如：第三人称限制视角，多线叙事...）",
    "tone": "基调光谱（如：从轻松日常到沉重命运...）"
  }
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

            let text = response.text || "{}";
            // Clean up markdown code blocks if present
            text = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

            let result;
            try {
                result = JSON.parse(text);
            } catch (e) {
                console.error("JSON Parse Error for Knowledge Base. Raw text:", text);
                throw e;
            }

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
                themes: result.themes || { central: "", motifs: [] },
                narrative: result.narrative || { rules: "", tone: "" },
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
