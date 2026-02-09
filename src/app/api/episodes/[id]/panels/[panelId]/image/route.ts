import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { saveImageToFile } from "@/lib/image/operations";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

// POST /api/episodes/[id]/panels/[panelId]/image - Upload panel image
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;
        const { panelId } = await params;

        // Verify panel exists
        const panel = await prisma.panel.findFirst({
            where: { id: panelId, episodeId },
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        const body = await request.json();
        const { imageData, mimeType } = body;

        if (!imageData) {
            return badRequestResponse("No image data provided");
        }

        // Save image
        const timestamp = Date.now();
        const filename = `panel_${panelId}_${timestamp}.png`;
        const imageUrl = await saveImageToFile(imageData, filename, "public/images");

        // Update panel
        await prisma.panel.update({
            where: { id: panelId },
            data: { imageUrl },
        });

        return successResponse({ imageUrl });
    } catch (error) {
        return handleApiError(error, "upload panel image");
    }
}
