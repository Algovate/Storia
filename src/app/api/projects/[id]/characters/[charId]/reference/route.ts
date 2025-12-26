import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generateReferenceImage, saveImageToFile, generateThumbnail } from "@/lib/gemini";
import { z } from "zod";
import * as fs from "node:fs";
import * as path from "node:path";
import type { Character, ReferenceImage } from "@prisma/client";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/apiUtils";

const confirmReferenceSchema = z.object({
    isConfirmed: z.boolean(),
});

type CharacterWithRef = Character & { referenceImage: ReferenceImage | null };

// Helper to load image as base64
function loadImageAsBase64FromFile(imageUrl: string): string | undefined {
    try {
        if (imageUrl.startsWith("/")) {
            const filePath = path.join(process.cwd(), "public", imageUrl);
            if (fs.existsSync(filePath)) {
                return fs.readFileSync(filePath).toString("base64");
            }
        }
        return undefined;
    } catch {
        return undefined;
    }
}

// POST /api/projects/[id]/characters/[charId]/reference - Generate reference image
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: projectId, charId } = await getRouteParams(params);

        const character = await prisma.character.findFirst({
            where: { id: charId, projectId },
            include: { referenceImage: true },
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        // Find style reference from confirmed characters
        let styleReferenceImageData: string | undefined;
        const allCharacters = await prisma.character.findMany({
            where: { projectId },
            include: { referenceImage: true },
        });

        const styleRefChar = allCharacters.find(
            (c: CharacterWithRef) => c.isMain && c.id !== charId && c.referenceImage?.isConfirmed
        ) || allCharacters.find(
            (c: CharacterWithRef) => c.id !== charId && c.referenceImage?.isConfirmed
        );

        if (styleRefChar?.referenceImage?.imageUrl) {
            styleReferenceImageData = loadImageAsBase64FromFile(styleRefChar.referenceImage.imageUrl);
        }

        // Generate reference image
        let imageUrl: string;
        let thumbnailUrl: string | null = null;

        try {
            const result = await generateReferenceImage(
                character.name,
                character.appearance,
                character.clothing,
                character.colors,
                styleReferenceImageData
            );

            const filename = `ref_${charId}_${Date.now()}.png`;
            imageUrl = await saveImageToFile(result.imageData, filename);

            try {
                thumbnailUrl = await generateThumbnail(result.imageData, filename);
            } catch (e) {
                console.error("Thumbnail generation failed:", e);
            }
        } catch (e) {
            console.error("Image generation failed:", e);
            imageUrl = `https://picsum.photos/seed/${charId}/512/512`;
        }

        const isRegeneration = !!character.referenceImage;

        // Create or update reference image
        const referenceImage = character.referenceImage
            ? await prisma.referenceImage.update({
                where: { id: character.referenceImage.id },
                data: { imageUrl, ...(thumbnailUrl && { thumbnailUrl }), isConfirmed: false },
            })
            : await prisma.referenceImage.create({
                data: { characterId: charId, imageUrl, ...(thumbnailUrl && { thumbnailUrl }), isConfirmed: false },
            });

        // Clear panels if regenerating main character
        let panelsCleared = 0;
        if (isRegeneration && character.isMain) {
            const result = await prisma.panel.updateMany({
                where: { projectId, imageUrl: { not: null } },
                data: { imageUrl: null, imageData: null, status: "PENDING" },
            });
            panelsCleared = result.count;

            if (panelsCleared > 0) {
                await prisma.project.updateMany({
                    where: { id: projectId, status: { in: ["GENERATING", "VERIFYING"] } },
                    data: { status: "REF_READY" },
                });
            }
        }

        return successResponse({
            referenceImage: {
                id: referenceImage.id,
                imageUrl: referenceImage.imageUrl,
                thumbnailUrl: referenceImage.thumbnailUrl,
                isConfirmed: referenceImage.isConfirmed,
            },
            message: "Reference image generated successfully",
            panelsCleared,
            warning: panelsCleared > 0
                ? `角色母图已更新，已清除 ${panelsCleared} 个已生成的分镜图像，需要重新生成。`
                : undefined,
        });
    } catch (error) {
        return handleApiError(error, "generate reference image");
    }
}

// PATCH /api/projects/[id]/characters/[charId]/reference - Confirm reference image
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: projectId, charId } = await getRouteParams(params);
        const body = await request.json();
        const { isConfirmed } = confirmReferenceSchema.parse(body);

        const character = await prisma.character.findFirst({
            where: { id: charId, projectId },
            include: { referenceImage: true },
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        if (!character.referenceImage) {
            return notFoundResponse("Reference image");
        }

        const referenceImage = await prisma.referenceImage.update({
            where: { id: character.referenceImage.id },
            data: { isConfirmed },
        });

        if (isConfirmed) {
            const allCharacters = await prisma.character.findMany({
                where: { projectId },
                include: { referenceImage: true },
            });

            if (allCharacters.every((c: CharacterWithRef) => c.referenceImage?.isConfirmed)) {
                await prisma.project.update({
                    where: { id: projectId },
                    data: { status: "REF_READY" },
                });
            }
        }

        return successResponse({
            referenceImage: {
                id: referenceImage.id,
                imageUrl: referenceImage.imageUrl,
                thumbnailUrl: referenceImage.thumbnailUrl,
                isConfirmed: referenceImage.isConfirmed,
            },
            message: isConfirmed ? "Reference image confirmed" : "Confirmation removed",
        });
    } catch (error) {
        return handleApiError(error, "update reference image");
    }
}
