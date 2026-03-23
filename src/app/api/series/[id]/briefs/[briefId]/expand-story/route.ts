/**
 * API Route: Expand EpisodeBrief to Full Story
 * POST /api/series/[id]/briefs/[briefId]/expand-story
 * 
 * Takes an EpisodeBrief and uses AI to generate a complete story script
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { expandStoryForBrief } from "@/lib/story-expansion";
import { requireSeriesOwnership } from "@/lib/auth/utils";

interface RouteParams {
    params: Promise<{
        id: string;
        briefId: string;
    }>;
}

export async function POST(
    request: NextRequest,
    { params }: RouteParams
) {
    try {
        const { id: seriesId, briefId } = await params;

        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        // Parse request body
        const body = await request.json().catch(() => ({}));
        const {
            targetWordCount,
            includeContext = true,
            customInstructions,
        } = body;

        const serviceResult = await expandStoryForBrief({
            seriesId,
            briefId,
            targetWordCount,
            includeContext,
            customInstructions,
        });

        if (!serviceResult.ok) {
            return NextResponse.json(
                { error: serviceResult.error },
                { status: serviceResult.status }
            );
        }

        return NextResponse.json({
            success: true,
            data: {
                rawText: serviceResult.data.rawText,
                wordCount: serviceResult.data.wordCount,
                estimatedDuration: serviceResult.data.estimatedDuration,
                usedContext: serviceResult.data.usedContext,
                analysis: serviceResult.data.analysis,
            },
        });

    } catch (error) {
        console.error("Error expanding story:", error);
        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : "Failed to expand story"
            },
            { status: 500 }
        );
    }
}
