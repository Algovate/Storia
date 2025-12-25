import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { generateReferenceImage, saveImageToFile, generateThumbnail } from "@/lib/gemini";
import { z } from "zod";
import * as fs from "node:fs";
import * as path from "node:path";
import type { Character, ReferenceImage } from "@prisma/client";

const confirmReferenceSchema = z.object({
    isConfirmed: z.boolean(),
});

type CharacterWithRef = Character & { referenceImage: ReferenceImage | null };

// POST /api/projects/[id]/characters/[charId]/reference - Generate reference image
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: projectId, charId } = await params;

        // Verify character exists and belongs to project
        const character = await prisma.character.findFirst({
            where: { id: charId, projectId },
            include: { referenceImage: true },
        });

        if (!character) {
            return NextResponse.json(
                { error: "Character not found" },
                { status: 404 }
            );
        }

        // Find style reference image (prefer main character, then any confirmed reference)
        let styleReferenceImageData: string | undefined;
        const allCharacters = await prisma.character.findMany({
            where: { projectId },
            include: { referenceImage: true },
        });

        // Prefer main character's confirmed reference, otherwise use any confirmed reference
        const mainCharacterWithRef = allCharacters.find(
            (c: CharacterWithRef) => c.isMain && c.id !== charId && c.referenceImage?.isConfirmed
        );
        const styleReferenceCharacter = mainCharacterWithRef || allCharacters.find(
            (c: CharacterWithRef) => c.id !== charId && c.referenceImage?.isConfirmed
        );

        if (styleReferenceCharacter?.referenceImage?.imageUrl) {
            // Load reference image as base64
            try {
                if (styleReferenceCharacter.referenceImage.imageUrl.startsWith("/")) {
                    const filePath = path.join(process.cwd(), "public", styleReferenceCharacter.referenceImage.imageUrl);
                    if (fs.existsSync(filePath)) {
                        const data = fs.readFileSync(filePath);
                        styleReferenceImageData = data.toString("base64");
                    }
                }
            } catch (loadError) {
                console.error("Failed to load style reference image:", loadError);
                // Continue without style reference if loading fails
            }
        }

        // Generate reference image using Gemini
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

            // Save full image to public folder
            const filename = `ref_${charId}_${Date.now()}.png`;
            imageUrl = await saveImageToFile(result.imageData, filename);

            // Generate and save thumbnail
            try {
                thumbnailUrl = await generateThumbnail(result.imageData, filename);
            } catch (thumbError) {
                console.error("Thumbnail generation failed:", thumbError);
                // Continue without thumbnail if generation fails
            }
        } catch (genError) {
            console.error("Image generation failed, using placeholder:", genError);
            // Fallback to placeholder if generation fails
            imageUrl = `https://picsum.photos/seed/${charId}/512/512`;
        }

        // Check if this is a regeneration (character already has a reference image)
        const isRegeneration = !!character.referenceImage;

        // Create or update reference image
        let referenceImage;
        if (character.referenceImage) {
            referenceImage = await prisma.referenceImage.update({
                where: { id: character.referenceImage.id },
                data: {
                    imageUrl,
                    ...(thumbnailUrl && { thumbnailUrl }),
                    isConfirmed: false,
                },
            });
        } else {
            referenceImage = await prisma.referenceImage.create({
                data: {
                    characterId: charId,
                    imageUrl,
                    ...(thumbnailUrl && { thumbnailUrl }),
                    isConfirmed: false,
                },
            });
        }

        // If regenerating and this is the main character, clear all generated panels
        let panelsCleared = 0;
        if (isRegeneration && character.isMain) {
            // Find all panels with generated images
            const panelsWithImages = await prisma.panel.findMany({
                where: {
                    projectId,
                    imageUrl: { not: null },
                },
            });

            if (panelsWithImages.length > 0) {
                // Clear image data and reset status for all panels
                await prisma.panel.updateMany({
                    where: {
                        projectId,
                        imageUrl: { not: null },
                    },
                    data: {
                        imageUrl: null,
                        imageData: null,
                        status: "PENDING",
                    },
                });

                panelsCleared = panelsWithImages.length;

                // Reset project status if it was in GENERATING or VERIFYING state
                const project = await prisma.project.findUnique({
                    where: { id: projectId },
                });

                if (project && (project.status === "GENERATING" || project.status === "VERIFYING")) {
                    await prisma.project.update({
                        where: { id: projectId },
                        data: { status: "REF_READY" },
                    });
                }
            }
        }

        return NextResponse.json({
            referenceImage: {
                id: referenceImage.id,
                imageUrl: referenceImage.imageUrl,
                thumbnailUrl: referenceImage.thumbnailUrl,
                isConfirmed: referenceImage.isConfirmed,
            },
            message: "Reference image generated successfully",
            panelsCleared,
            warning: panelsCleared > 0
                ? `角色母图已更新，已清除 ${panelsCleared} 个已生成的分镜图像，需要在"生成漫画"页面重新生成。`
                : undefined,
        });
    } catch (error) {
        console.error("Failed to generate reference image:", error);
        return NextResponse.json(
            { error: "Failed to generate reference image" },
            { status: 500 }
        );
    }
}

// PATCH /api/projects/[id]/characters/[charId]/reference - Confirm reference image
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: projectId, charId } = await params;
        const body = await request.json();
        const { isConfirmed } = confirmReferenceSchema.parse(body);

        // Verify character exists
        const character = await prisma.character.findFirst({
            where: { id: charId, projectId },
            include: { referenceImage: true },
        });

        if (!character) {
            return NextResponse.json(
                { error: "Character not found" },
                { status: 404 }
            );
        }

        if (!character.referenceImage) {
            return NextResponse.json(
                { error: "No reference image to confirm" },
                { status: 400 }
            );
        }

        // Update reference image confirmation status
        const referenceImage = await prisma.referenceImage.update({
            where: { id: character.referenceImage.id },
            data: { isConfirmed },
        });

        // If all characters have confirmed references, update project status
        if (isConfirmed) {
            const allCharacters = await prisma.character.findMany({
                where: { projectId },
                include: { referenceImage: true },
            });

            const allConfirmed = allCharacters.every(
                (c: CharacterWithRef) => c.referenceImage?.isConfirmed
            );

            if (allConfirmed) {
                await prisma.project.update({
                    where: { id: projectId },
                    data: { status: "REF_READY" },
                });
            }
        }

        return NextResponse.json({
            referenceImage: {
                id: referenceImage.id,
                imageUrl: referenceImage.imageUrl,
                thumbnailUrl: referenceImage.thumbnailUrl,
                isConfirmed: referenceImage.isConfirmed,
            },
            message: isConfirmed ? "Reference image confirmed" : "Confirmation removed",
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { error: "Validation failed", details: error.errors },
                { status: 400 }
            );
        }

        console.error("Failed to update reference image:", error);
        return NextResponse.json(
            { error: "Failed to update reference image" },
            { status: 500 }
        );
    }
}
