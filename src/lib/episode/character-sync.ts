import prisma from "@/lib/infra/db";
import { SeriesCharacter, Prisma, PrismaClient } from "@prisma/client";
import { SerializedCharacterForm, SerializedCharacterImages } from "@/types/character-sync";

// Helper type to handle potentially missing generated types
interface SeriesCharacterWithJson extends SeriesCharacter {
    imagesJson: string | null;
    formsJson: string | null;
    imageType: string | null;
}

/**
 * Synchronizes character forms from a SeriesCharacter to an EpisodeCharacter.
 * This handles creating new forms and updating existing ones based on name matching.
 */
export async function syncCharacterFormsFromSeries(
    episodeCharacterId: string,
    seriesCharacter: SeriesCharacter | SeriesCharacterWithJson,
    defaultFormId?: string,
    tx: Prisma.TransactionClient | PrismaClient = prisma
) {
    const sc = seriesCharacter as SeriesCharacterWithJson;
    // Parse forms from series character
    let formsData: SerializedCharacterForm[] = [];
    if (sc.formsJson) {
        try {
            formsData = JSON.parse(sc.formsJson) as SerializedCharacterForm[];
        } catch (e) {
            console.error("Failed to parse formsJson", e);
        }
    }

    // Parse default images fallback
    let defaultImages: SerializedCharacterImages = {};
    if (sc.imagesJson) {
        try {
            defaultImages = JSON.parse(sc.imagesJson) as SerializedCharacterImages;
        } catch (e) {
            console.error("Failed to parse imagesJson", e);
        }
    }

    const imageType = sc.imageType || 'faceSheet';
    if (sc.imageUrl && !defaultImages[imageType]) {
        defaultImages[imageType] = sc.imageUrl;
    }

    // If no forms data, at least ensure default form matches series character main appearance
    if (formsData.length === 0) {
        // We will handle this by creating/updating a "Default" form in the loop if we construct it artificially,
        // OR we can just update the default form if passed.
        // Let's construct a synthetic form list if empty, to ensure at least one form exists (the default one).
        formsData.push({
            name: "默认形态", // Or "Default"
            description: "初始形态",
            appearance: seriesCharacter.appearance,
            clothing: seriesCharacter.clothing,
            colors: seriesCharacter.colors,
            order: 0,
            images: defaultImages
        });
    }

    // Fetch existing forms for the episode character
    const existingForms = await tx.characterForm.findMany({
        where: { characterId: episodeCharacterId }
    });

    const formMap = new Map(existingForms.map(f => [f.name, f]));
    const processedFormIds: string[] = [];
    let updatedDefaultFormId = defaultFormId;

    // Process each form from series
    for (const formData of formsData) {
        const images = formData.images || {};

        // Prepare form data
        const formUpdateData = {
            description: formData.description,
            appearance: formData.appearance,
            clothing: formData.clothing,
            colors: formData.colors,
            order: formData.order,
            faceSheetImageUrl: images.faceSheet || null,
            threeViewImageUrl: images.threeView || null,
            actionPoseImageUrl: images.actionPose || null,
            outfitDesignImageUrl: images.outfitDesign || null,
            itemDesignImageUrl: images.itemDesign || null,
        };

        const existingForm = formMap.get(formData.name);

        if (existingForm) {
            // Update existing form
            await tx.characterForm.update({
                where: { id: existingForm.id },
                data: formUpdateData
            });
            processedFormIds.push(existingForm.id);

            // If this is the "default" form or first form, candidate for default
            if (!updatedDefaultFormId && formData.order === 0) {
                updatedDefaultFormId = existingForm.id;
            }
        } else {
            // Create new form
            const newForm = await tx.characterForm.create({
                data: {
                    characterId: episodeCharacterId,
                    name: formData.name,
                    ...formUpdateData
                }
            });
            processedFormIds.push(newForm.id);

            if (!updatedDefaultFormId && formData.order === 0) {
                updatedDefaultFormId = newForm.id;
            }
        }
    }

    // Ensure character has a default form
    if (!updatedDefaultFormId && processedFormIds.length > 0) {
        updatedDefaultFormId = processedFormIds[0];
    }

    if (updatedDefaultFormId) {
        await tx.character.update({
            where: { id: episodeCharacterId },
            data: { defaultFormId: updatedDefaultFormId }
        });
    }

    return processedFormIds;
}
