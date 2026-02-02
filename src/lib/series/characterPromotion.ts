import prisma from "@/lib/infra/db";

export interface PromotionResult {
    success: boolean;
    characterId: string;
    seriesCharacterId?: string;
    error?: string;
}

/**
 * Core logic to promote an episode character to a series character
 */
export async function promoteCharacterToSeries(
    seriesId: string,
    characterId: string
): Promise<PromotionResult> {
    try {
        const episodeCharacter = await prisma.character.findUnique({
            where: { id: characterId },
            include: {
                defaultForm: true,
                forms: { orderBy: { order: 'asc' } },
                episode: { select: { seriesId: true } }
            } as any,
        });

        if (!episodeCharacter) {
            return { success: false, characterId, error: "Character not found" };
        }

        // Check if already promoted
        if (episodeCharacter.seriesCharacterId) {
            return {
                success: false,
                characterId,
                error: `Character "${episodeCharacter.name}" is already linked to a series character`
            };
        }

        const ec = episodeCharacter as any;

        // Verify the character's episode belongs to this series
        if (ec.episode.seriesId !== seriesId) {
            return { success: false, characterId, error: "Character does not belong to this series" };
        }

        // Check for duplicate name in series
        const existing = await prisma.seriesCharacter.findFirst({
            where: { seriesId, name: episodeCharacter.name },
        });
        if (existing) {
            return {
                success: false,
                characterId,
                error: `Series character "${episodeCharacter.name}" already exists`
            };
        }

        // Get all images from default form
        const df = episodeCharacter.defaultForm as any;
        if (!df) {
            return { success: false, characterId, error: "Character must have a default form" };
        }

        // Collect all images
        const images = {
            faceSheet: df.faceSheetImageUrl,
            threeView: df.threeViewImageUrl,
            actionPose: df.actionPoseImageUrl,
            outfitDesign: df.outfitDesignImageUrl,
            itemDesign: df.itemDesignImageUrl,
        };

        // Determine primary image and type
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

        // Serialize all forms
        const formsData = episodeCharacter.forms.map((f: any) => ({
            name: f.name,
            description: f.description,
            appearance: f.appearance,
            clothing: f.clothing,
            colors: f.colors,
            order: f.order,
            images: {
                faceSheet: f.faceSheetImageUrl,
                threeView: f.threeViewImageUrl,
                actionPose: f.actionPoseImageUrl,
                outfitDesign: f.outfitDesignImageUrl,
                itemDesign: f.itemDesignImageUrl,
            }
        }));

        // Create the series character from episode character
        const seriesCharacter = await prisma.seriesCharacter.create({
            data: {
                seriesId,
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
                voiceConfig: episodeCharacter.voiceConfig,

                // Save primary image and type
                imageUrl: primaryImage,
                imageType: imageType,

                // Save all images as JSON
                imagesJson: JSON.stringify(images),

                // Save all forms as JSON
                formsJson: JSON.stringify(formsData),

                thumbnailUrl: null,
                imageData: null,
                isConfirmed: true,
            },
        });

        // Link the original episode character back to the new series character
        await prisma.character.update({
            where: { id: characterId },
            data: {
                seriesCharacterId: seriesCharacter.id,
                lastSyncedAt: new Date(),
                lastSyncDirection: "to-series",
            },
        });

        return {
            success: true,
            characterId,
            seriesCharacterId: seriesCharacter.id
        };

    } catch (error) {
        console.error("Promotion failed:", error);
        return {
            success: false,
            characterId,
            error: error instanceof Error ? error.message : "Unknown error"
        };
    }
}
