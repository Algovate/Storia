import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import {
    getRouteParams,
    handleApiError,
    notFoundResponse,
    successResponse,
} from "@/lib/api/utils";
import { requireSeriesOwnership } from "@/lib/auth/utils";

// POST /api/series/[id]/characters/[characterId]/forms/[formId]/default - Set default form
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string; formId: string }> }
) {
    try {
        const { id: seriesId, characterId, formId } = await getRouteParams(params);
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof Response) return authResult;

        const character = await prisma.seriesCharacter.findFirst({
            where: { id: characterId, seriesId },
            select: { id: true },
        });
        if (!character) {
            return notFoundResponse("Series character");
        }

        const form = await prisma.seriesCharacterForm.findFirst({
            where: { id: formId, characterId },
            select: { id: true },
        });
        if (!form) {
            return notFoundResponse("Series character form");
        }

        await prisma.$transaction([
            prisma.seriesCharacter.update({
                where: { id: characterId },
                data: { defaultFormId: formId },
            }),
            prisma.seriesCharacterForm.updateMany({
                where: { characterId },
                data: { isDefault: false },
            }),
            prisma.seriesCharacterForm.update({
                where: { id: formId },
                data: { isDefault: true },
            }),
        ]);

        return successResponse({ defaultFormId: formId });
    } catch (error) {
        return handleApiError(error, "set default series character form");
    }
}
