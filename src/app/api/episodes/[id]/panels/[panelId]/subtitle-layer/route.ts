import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import {
    generateSubtitleLayerPNG,
    generateSubtitleLayerJSON,
    generateSubtitleLayerSVG,
} from "@/lib/subtitles/layerGenerator";
import { DialogueConfig, SFXConfig } from "@/lib/subtitles/textDrawing";
import { loadPublicImageAsBase64 } from "@/lib/image/operations";
import * as fs from "node:fs";
import * as path from "node:path";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

// Helper to get image dimensions
async function getImageDimensions(imageUrl: string): Promise<{ width: number; height: number }> {
    const imageData = await loadPublicImageAsBase64(imageUrl);
    if (imageData) {
        try {
            const { loadImage } = await import("canvas");
            const img = await loadImage(Buffer.from(imageData, "base64"));
            return { width: img.width, height: img.height };
        } catch (e) {
            console.error("Failed to load image dimensions:", e);
        }
    }
    return { width: 1024, height: 1024 };
}

// Helper to ensure export directory exists
async function ensureExportDir(episodeId: string): Promise<string> {
    const { getStorageExportsPath } = await import("@/lib/config/server");
    const exportsStoragePath = getStorageExportsPath();
    const exportDir = path.join(process.cwd(), exportsStoragePath, episodeId, "subtitle-layers");
    if (!fs.existsSync(exportDir)) {
        fs.mkdirSync(exportDir, { recursive: true });
    }
    return exportDir;
}

// GET /api/episodes/[id]/panels/[panelId]/subtitle-layer?format=png|json|svg
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;
        const format = new URL(request.url).searchParams.get("format") || "png";

        if (!["png", "json", "svg"].includes(format)) {
            return badRequestResponse("Invalid format. Must be 'png', 'json', or 'svg'");
        }

        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: { episode: true },
        });

        if (!panel || panel.episodeId !== episodeId) {
            return notFoundResponse("Panel");
        }

        const imageUrl = panel.imageUrl;
        if (!imageUrl) {
            return badRequestResponse("Panel has no image");
        }

        const { width, height } = await getImageDimensions(imageUrl);

        const dialogueConfig: DialogueConfig | undefined = panel.dialogue
            ? { text: panel.dialogue, position: "bottom_center", style: "speech_bubble" }
            : undefined;

        let sfxConfig: SFXConfig | undefined;
        if (panel.sfxConfig) {
            try {
                sfxConfig = JSON.parse(panel.sfxConfig) as SFXConfig;
            } catch {
                sfxConfig = undefined;
            }
        }

        // Get configured exports path for URL generation
        const { getStorageExportsPath } = await import("@/lib/config/server");
        const exportsStoragePath = getStorageExportsPath();
        // Calculate public URL path (remove 'public/' prefix from storage path)
        const publicExportsPath = exportsStoragePath.replace(/^public\/?/, '');

        switch (format) {
            case "png": {
                const imageData = await generateSubtitleLayerPNG(width, height, dialogueConfig, sfxConfig);
                const exportDir = await ensureExportDir(episodeId);
                const filename = `panel_${panelId}_subtitle_layer.png`;
                fs.writeFileSync(path.join(exportDir, filename), Buffer.from(imageData, "base64"));
                return successResponse({
                    url: `/${publicExportsPath}/${episodeId}/subtitle-layers/${filename}`,
                    format: "png",
                    panelId,
                });
            }

            case "json": {
                const jsonData = generateSubtitleLayerJSON(width, height, dialogueConfig, sfxConfig);
                return successResponse({ panel_id: panelId, width, height, ...jsonData });
            }

            case "svg": {
                const svgContent = generateSubtitleLayerSVG(width, height, dialogueConfig, sfxConfig);
                const exportDir = await ensureExportDir(episodeId);
                const filename = `panel_${panelId}_subtitle_layer.svg`;
                fs.writeFileSync(path.join(exportDir, filename), svgContent, "utf-8");
                return successResponse({
                    url: `/${publicExportsPath}/${episodeId}/subtitle-layers/${filename}`,
                    format: "svg",
                    panelId,
                });
            }

            default:
                return badRequestResponse("Invalid format");
        }
    } catch (error) {
        return handleApiError(error, "generate subtitle layer");
    }
}
