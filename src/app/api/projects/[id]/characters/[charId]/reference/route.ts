import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { generateReferenceImage, saveImageToFile } from "@/lib/gemini";
import { z } from "zod";

const confirmReferenceSchema = z.object({
    isConfirmed: z.boolean(),
});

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

        // Generate reference image using Gemini
        let imageUrl: string;

        try {
            const result = await generateReferenceImage(
                character.name,
                character.appearance,
                character.clothing,
                character.colors
            );

            // Save image to public folder
            const filename = `ref_${charId}_${Date.now()}.png`;
            imageUrl = await saveImageToFile(result.imageData, filename);
        } catch (genError) {
            console.error("Image generation failed, using placeholder:", genError);
            // Fallback to placeholder if generation fails
            imageUrl = `https://picsum.photos/seed/${charId}/512/512`;
        }

        // Create or update reference image
        let referenceImage;
        if (character.referenceImage) {
            referenceImage = await prisma.referenceImage.update({
                where: { id: character.referenceImage.id },
                data: {
                    imageUrl,
                    isConfirmed: false,
                },
            });
        } else {
            referenceImage = await prisma.referenceImage.create({
                data: {
                    characterId: charId,
                    imageUrl,
                    isConfirmed: false,
                },
            });
        }

        return NextResponse.json({
            referenceImage: {
                id: referenceImage.id,
                imageUrl: referenceImage.imageUrl,
                isConfirmed: referenceImage.isConfirmed,
            },
            message: "Reference image generated successfully",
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
                (c) => c.referenceImage?.isConfirmed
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
