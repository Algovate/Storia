import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import {
    getRouteParams,
    handleApiError,
    notFoundResponse,
    successResponse,
} from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

// POST /api/episodes/[id]/characters/[charId]/forms/[formId]/default - Set default form
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string; formId: string }> }
) {
    try {
        const { id: episodeId, charId, formId } = await getRouteParams(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
            select: { id: true },
        });
        if (!character) {
            return notFoundResponse("Character");
        }

        const form = await prisma.characterForm.findFirst({
            where: { id: formId, characterId: charId },
            select: { id: true },
        });
        if (!form) {
            return notFoundResponse("Character form");
        }

        await prisma.character.update({
            where: { id: charId },
            data: { defaultFormId: formId },
        });

        return successResponse({ defaultFormId: formId });
    } catch (error) {
        return handleApiError(error, "set default character form");
    }
}
