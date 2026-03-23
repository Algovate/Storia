import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";
import { requireSeriesOwnership } from "@/lib/auth/utils";

const promoteCharacterSchema = z.object({
    characterId: z.string().min(1, "Character ID is required"),
});

/**
 * POST /api/series/[id]/characters/promote
 * Promote a episode character to a series character template
 */
import { promoteCharacterToSeries } from "@/lib/series/characterPromotion";

// POST /api/series/[id]/characters/promote
// Promotes an episode character to a series character template
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const { characterId } = body;

        if (!characterId) {
            return errorResponse("Character ID is required", 400);
        }

        const result = await promoteCharacterToSeries(seriesId, characterId);

        if (!result.success) {
            return errorResponse(result.error || "Promotion failed", 400);
        }

        const seriesCharacter = await prisma.seriesCharacter.findUnique({
            where: { id: result.seriesCharacterId }
        });

        return successResponse({
            seriesCharacter,
            linkedCharacterId: characterId,
        }, 201);

    } catch (error) {
        return handleApiError(error, "promote character to series");
    }
}
