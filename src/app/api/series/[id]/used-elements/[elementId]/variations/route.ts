import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse } from "@/lib/api/utils";
import { generateVariations } from "@/lib/ai/variationGenerator";

// POST /api/series/[id]/used-elements/[elementId]/variations
// Generate variations for a specific element
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; elementId: string }> }
) {
    const { id: seriesId, elementId } = await params;
    try {
        const element = await prisma.usedElement.findFirst({
            where: { id: elementId, seriesId },
        });

        if (!element) {
            return notFoundResponse("UsedElement");
        }

        const variations = await generateVariations(
            element.elementType,
            element.description,
            element.usageCount
        );

        return successResponse({ suggestions: variations });
    } catch (error) {
        return handleApiError(error, "generate variations");
    }
}
