import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, errorResponse, getRouteParams } from "@/lib/api/utils";
import { z } from "zod";

const pushCharacterSchema = z.object({
    episodeCharacterId: z.string(),
});

// POST /api/series/[id]/characters/push
// Updates a series character with data from an episode character
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: seriesId } = await getRouteParams(params);
        const body = await request.json();
        const { episodeCharacterId } = pushCharacterSchema.parse(body);

        // 1. Fetch Episode Character with default form (for reference images)
        const episodeCharacter = await prisma.character.findUnique({
            where: { id: episodeCharacterId },
            include: {
                defaultForm: true,
                forms: { orderBy: { order: 'asc' } },
            } as any,
        });

        if (!episodeCharacter) {
            return notFoundResponse("Episode character");
        }

        if (!episodeCharacter.seriesCharacterId) {
            return errorResponse("Character is not linked to a series character", 400);
        }

        // 2. Fetch Series Character to ensure it exists and belongs to this series
        const seriesCharacter = await prisma.seriesCharacter.findUnique({
            where: { id: episodeCharacter.seriesCharacterId },
        });

        if (!seriesCharacter) {
            return notFoundResponse("Series character");
        }

        if (seriesCharacter.seriesId !== seriesId) {
            return errorResponse("Series character does not belong to this series", 400);
        }

        // Get default form
        const df = episodeCharacter.defaultForm as any;
        if (!df) {
            return errorResponse("Episode character must have a default form", 400);
        }

        // Prepare Update Data from defaultForm
        const updateData: any = {
            name: episodeCharacter.name,
            description: episodeCharacter.description,

            // Copy from defaultForm (not Character)
            appearance: df.appearance,
            clothing: df.clothing,
            colors: df.colors,

            personality: episodeCharacter.personality,
            gender: episodeCharacter.gender,
            ageRange: episodeCharacter.ageRange,
            storyRole: episodeCharacter.storyRole,
        };

        // Only update voiceConfig if not null
        if (episodeCharacter.voiceConfig) {
            updateData.voiceConfig = episodeCharacter.voiceConfig;
        }

        // Handle Images
        const images = {
            faceSheet: df.faceSheetImageUrl,
            threeView: df.threeViewImageUrl,
            actionPose: df.actionPoseImageUrl,
            outfitDesign: df.outfitDesignImageUrl,
            itemDesign: df.itemDesignImageUrl,
        };

        const primaryImage =
            df.faceSheetImageUrl ||
            df.threeViewImageUrl ||
            df.actionPoseImageUrl ||
            df.outfitDesignImageUrl ||
            df.itemDesignImageUrl;

        const imageType =
            df.faceSheetImageUrl ? 'faceSheet' :
                df.threeViewImageUrl ? 'threeView' :
                    df.actionPoseImageUrl ? 'actionPose' :
                        df.outfitDesignImageUrl ? 'outfitDesign' :
                            df.itemDesignImageUrl ? 'itemDesign' :
                                null;

        if (primaryImage) {
            updateData.imageType = imageType;
            updateData.imagesJson = JSON.stringify(images);
            updateData.isConfirmed = true;
        }

        // Perform Update
        const updatedSeriesCharacter = await prisma.seriesCharacter.update({
            where: { id: seriesCharacter.id },
            data: updateData,
        });

        // Sync Forms - Delete existing forms and create new ones
        // Delete all existing forms for this character
        await prisma.seriesCharacterForm.deleteMany({
            where: { characterId: seriesCharacter.id }
        });

        // Create new forms from episode character
        const newForms = await Promise.all(
            episodeCharacter.forms.map(async (f: any) => {
                return prisma.seriesCharacterForm.create({
                    data: {
                        characterId: seriesCharacter.id,
                        name: f.name,
                        description: f.description || null,
                        appearance: f.appearance,
                        clothing: f.clothing,
                        colors: f.colors,
                        order: f.order,
                        isDefault: f.id === episodeCharacter.defaultFormId,
                        faceSheetImageUrl: f.faceSheetImageUrl || null,
                        threeViewImageUrl: f.threeViewImageUrl || null,
                        actionPoseImageUrl: f.actionPoseImageUrl || null,
                        outfitDesignImageUrl: f.outfitDesignImageUrl || null,
                        itemDesignImageUrl: f.itemDesignImageUrl || null,
                        referenceVideoUrl: f.referenceVideoUrl || null,
                    }
                });
            })
        );

        // Set default form if exists
        const defaultForm = newForms.find(f => f.isDefault) || newForms[0];
        if (defaultForm) {
            await prisma.seriesCharacter.update({
                where: { id: seriesCharacter.id },
                data: { defaultFormId: defaultForm.id }
            });
        }

        // Update episode character's sync status
        await prisma.character.update({
            where: { id: episodeCharacterId },
            data: {
                lastSyncedAt: new Date(),
                lastSyncDirection: "to-series",
            }
        });

        return successResponse({ seriesCharacter: updatedSeriesCharacter });

    } catch (error) {
        return handleApiError(error, "push episode character to series");
    }
}
