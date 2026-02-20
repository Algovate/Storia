import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/infra/db";
import { requireSeriesOwnership } from "@/lib/auth/utils";
import { StoryAnalyzer } from "@/lib/ai/story/analyzer";
import { ParsedChapter, ChapterAnalysis } from "@/lib/ai/story/types";

export const maxDuration = 300; // 5 minutes timeout for batch analysis

export async function POST(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const params = await context.params;
    const seriesId = params.id;

    try {
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) {
            return authResult;
        }

        // 1. Fetch Series Outline
        const outline = await prisma.seriesOutline.findUnique({
            where: { seriesId },
        });

        if (!outline || !outline.parsedChapters) {
            return NextResponse.json(
                { error: "No parsed chapters found. Please upload a novel first." },
                { status: 404 }
            );
        }

        const chapters = JSON.parse(outline.parsedChapters as string) as ParsedChapter[];

        if (chapters.length === 0) {
            return NextResponse.json(
                { error: "Chapter list is empty." },
                { status: 400 }
            );
        }

        // 2. Initialize Analyzer
        const analyzer = new StoryAnalyzer();
        const analyses: Record<string, ChapterAnalysis> = {};

        // 3. Smart Batch Process (Optimized for performance and cost)
        // Strategy: First 5 chapters + Last 3 chapters + Every 10th chapter in between
        // Filter: Skip chapters with < 100 characters (likely author notes/placeholders)

        const SAMPLE_STEP = 10;
        const MIN_CHARS = 100;

        const chaptersToAnalyze = chapters.filter((ch, index) => {
            // Always keep first 5
            if (index < 5) return true;
            // Always keep last 3
            if (index >= chapters.length - 3) return true;
            // Keep every Nth chapter
            if (index % SAMPLE_STEP === 0) return true;
            return false;
        }).filter(ch => ch.content.length > MIN_CHARS);

        console.log(`Deep Analysis: Selected ${chaptersToAnalyze.length} / ${chapters.length} chapters for analysis.`);

        // Use batch analysis to reduce API calls
        const BATCH_SIZE = 5;
        const totalBatches = Math.ceil(chaptersToAnalyze.length / BATCH_SIZE);

        console.log(`Batch Analysis: Processing ${chaptersToAnalyze.length} chapters in ${totalBatches} batches (batch size: ${BATCH_SIZE})...`);

        for (let i = 0; i < chaptersToAnalyze.length; i += BATCH_SIZE) {
            const batch = chaptersToAnalyze.slice(i, i + BATCH_SIZE);
            const batchNum = Math.floor(i / BATCH_SIZE) + 1;

            console.log(`Processing batch ${batchNum}/${totalBatches} (${batch.length} chapters)...`);

            try {
                // Use batch analysis method
                const batchResults = await analyzer.analyzeChaptersBatch(batch);

                // Track success/error counts
                let successCount = 0;
                let errorCount = 0;

                batchResults.forEach(res => {
                    analyses[res.chapterId] = res.analysis;
                    if (res.error) {
                        errorCount++;
                        console.warn(`Chapter ${res.chapterId} had issue: ${res.error}`);
                    } else {
                        successCount++;
                    }
                });

                console.log(`Batch ${batchNum} completed: ${successCount} success, ${errorCount} with issues`);

            } catch (error) {
                console.error(`Batch ${batchNum} completely failed:`, error);

                // Fallback to individual processing (already handled by analyzeChaptersBatch, but extra safety)
                console.log(`Emergency fallback for batch ${batchNum}...`);
                for (const chapter of batch) {
                    try {
                        const analysis = await analyzer.analyzeChapter(chapter);
                        analyses[chapter.id] = analysis;
                    } catch (chError) {
                        console.error(`Individual chapter ${chapter.id} also failed:`, chError);
                        analyses[chapter.id] = {
                            id: chapter.id,
                            title: chapter.title,
                            summary: "分析失败",
                            charactersPresent: [],
                            keyEvents: [],
                            locations: []
                        };
                    }
                }
            }

            // Rate limit protection: 1 second delay between batches
            if (i + BATCH_SIZE < chaptersToAnalyze.length) {
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }

        // 4. Build Knowledge Base
        const knowledgeBase = await analyzer.buildKnowledgeBase(chapters, analyses);

        // 5. Save to Database
        // We'll store this in a new field `storyBible` in SeriesOutline if it existed,
        // or for now, we can put it in a JSON field or just updated parsedArcs (not ideal).
        // Let's check schema. We might need a new field.
        // For now, let's store it in `rawOutline` as a stringified JSON block 
        // OR reuse `parsedArcs` temporarily if we want to hack it, but that's bad.

        // BETTER: Create a new migration for `storyBible` field in `SeriesOutline`.
        // BUT user asked to "Implement actions", maybe I can't run migration easily? 
        // I can run `npx prisma migrate dev`.
        // Let's stick to using what we have. `rawOutline` is meant for user text.
        // `parsedArcs` is JSON.
        // Let's use a new file in the file system? No, DB is better.

        // Workaround: We will prepend it to `rawOutline` purely for storage 
        // if we can't change schema.
        // Wait, I am an engineer. I should add the column.

        // DECISION: I will add `storyBible` column to `SeriesOutline` model.

        // 5. Save to Database
        // 5. Save to Database (SeriesOutline)
        await prisma.seriesOutline.update({
            where: { seriesId },
            data: {
                storyBible: JSON.stringify(knowledgeBase),
            }
        });

        // 6. Sync to SeriesBible (for View Details panel)
        try {
            // Helper to get rule content by category
            const getRules = (category: string) =>
                knowledgeBase.worldRules
                    .filter(r => r.category === category)
                    .map(r => `[${r.name}]\n${r.description}`)
                    .join('\n\n');

            // Handle series summary being string or object
            const summaryText = typeof knowledgeBase.seriesSummary === 'string'
                ? knowledgeBase.seriesSummary
                : knowledgeBase.seriesSummary.synopsis;

            await prisma.seriesBible.upsert({
                where: { seriesId },
                create: {
                    seriesId,
                    worldSetting: getRules('other') || summaryText.slice(0, 500),
                    magicSystem: getRules('magic'),
                    socialRules: getRules('society'),
                    geography: getRules('geography'),
                    timePeriod: getRules('history'),
                    centralTheme: knowledgeBase.themes?.central || (typeof knowledgeBase.seriesSummary === 'object' ? knowledgeBase.seriesSummary.logline : null),
                    thematicMotifs: knowledgeBase.themes?.motifs?.join('\n') || null,
                    narrativeRules: knowledgeBase.narrative?.rules || null,
                    toneSpectrum: knowledgeBase.narrative?.tone || null,
                },
                update: {
                    worldSetting: getRules('other') || summaryText.slice(0, 500),
                    magicSystem: getRules('magic'),
                    socialRules: getRules('society'),
                    geography: getRules('geography'),
                    timePeriod: getRules('history'),
                    centralTheme: knowledgeBase.themes?.central || (typeof knowledgeBase.seriesSummary === 'object' ? knowledgeBase.seriesSummary.logline : null),
                    thematicMotifs: knowledgeBase.themes?.motifs?.join('\n') || null,
                    narrativeRules: knowledgeBase.narrative?.rules || null,
                    toneSpectrum: knowledgeBase.narrative?.tone || null,
                }
            });
            console.log("Synced analysis to SeriesBible");
        } catch (syncError) {
            console.error("Failed to sync to SeriesBible:", syncError);
            // Non-blocking error
        }

        return NextResponse.json({
            success: true,
            knowledgeBase
        });

    } catch (error) {
        console.error("Analysis failed:", error);
        const message = error instanceof Error ? error.message : "Failed to analyze novel.";
        return NextResponse.json(
            { error: message },
            { status: 500 }
        );
    }
}
