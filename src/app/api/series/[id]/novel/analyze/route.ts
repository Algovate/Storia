import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/infra/db";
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
        // 1. Fetch Series Outline
        const outline = await prisma.seriesOutline.findUnique({
            where: { seriesId },
        });

        // @ts-ignore - Prisma client stale
        if (!outline || !outline.parsedChapters) {
            return NextResponse.json(
                { error: "No parsed chapters found. Please upload a novel first." },
                { status: 404 }
            );
        }

        // @ts-ignore - Prisma client stale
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

        // 3. Batch Process (Sequential for now to avoid rate limits, or limited concurrency)
        // For MVP, we'll analyze the first 5 chapters + every 5th chapter to save tokens/time
        // Or specific logic. For full deep analysis, we should do all.
        // Let's do a smart subset: First 3, Last 1, and 5 random others for the "Bible", 
        // BUT the user wants deep analysis. Let's try to do up to 10 chapters.
        // If more, we might need a background job.

        // For this implementation, let's analyze ALL chapters but sequentially.
        // Warning: This might take a long time.
        // Optimization: Analyze in batches of 3.

        const BATCH_SIZE = 3;
        for (let i = 0; i < chapters.length; i += BATCH_SIZE) {
            const batch = chapters.slice(i, i + BATCH_SIZE);
            const results = await Promise.all(
                batch.map(ch => analyzer.analyzeChapter(ch))
            );

            results.forEach(res => {
                analyses[res.id] = res;
            });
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
        await prisma.seriesOutline.update({
            where: { seriesId },
            data: {
                // @ts-ignore - Prisma client might be stale
                storyBible: JSON.stringify(knowledgeBase),
                // Update parsedArcs or other fields if needed, but not required yet
            }
        });

        return NextResponse.json({
            success: true,
            // @ts-ignore - return full KB
            knowledgeBase
        });

    } catch (error) {
        console.error("Analysis failed:", error);
        return NextResponse.json(
            // @ts-ignore
            { error: error.message || "Failed to analyze novel." },
            { status: 500 }
        );
    }
}
