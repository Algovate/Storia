import prisma from "@/lib/infra/db";
import { SeriesCharacter, SeriesCharacterForm, Prisma, PrismaClient } from "@prisma/client";
import { SerializedCharacterForm, SerializedCharacterImages } from "@/types/character-sync";

// Helper type to handle potentially missing generated types
interface SeriesCharacterWithJson extends SeriesCharacter {
    imagesJson: string | null;
    formsJson: string | null;
    imageType: string | null;
    defaultForm?: SeriesCharacterForm | null;
    forms?: SeriesCharacterForm[];  // Array of form records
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
    // Priority: 1) forms relation (array of SeriesCharacterForm records)
    //          2) formsJson (legacy JSON string)
    let formsData: SerializedCharacterForm[] = [];



    // First, try to read from the forms relation (modern approach)
    if (sc.forms && sc.forms.length > 0) {
        formsData = sc.forms.map((form) => {
            return {
                name: form.name,
                description: form.description || "",
                appearance: form.appearance || "",
                clothing: form.clothing || "",
                colors: form.colors || "",
                order: form.order,
                isDefault: form.isDefault || false,  // Track which form is the default
                images: {
                    faceSheet: form.faceSheetImageUrl || null,
                    threeView: form.threeViewImageUrl || null,
                    actionPose: form.actionPoseImageUrl || null,
                    outfitDesign: form.outfitDesignImageUrl || null,
                    itemDesign: form.itemDesignImageUrl || null
                }
            };
        });
    }
    // Fallback to formsJson if no forms relation exists
    else if (sc.formsJson) {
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


    // If no forms data, at least ensure default form matches series character main appearance
    if (formsData.length === 0) {
        // We will handle this by creating/updating a "Default" form in the loop if we construct it artificially,
        // OR we can just update the default form if passed.
        // Let's construct a synthetic form list if empty, to ensure at least one form exists (the default one).

        // AntiGravity Fix: If no specific faceSheet image, use the main series character image from defaultForm
        // Copy ALL image fields from the defaultForm if available
        const formImages: SerializedCharacterImages = { ...defaultImages };

        if (sc.defaultForm) {
            if (sc.defaultForm.faceSheetImageUrl) formImages.faceSheet = sc.defaultForm.faceSheetImageUrl;
            if (sc.defaultForm.threeViewImageUrl) formImages.threeView = sc.defaultForm.threeViewImageUrl;
            if (sc.defaultForm.actionPoseImageUrl) formImages.actionPose = sc.defaultForm.actionPoseImageUrl;
            if (sc.defaultForm.outfitDesignImageUrl) formImages.outfitDesign = sc.defaultForm.outfitDesignImageUrl;
            if (sc.defaultForm.itemDesignImageUrl) formImages.itemDesign = sc.defaultForm.itemDesignImageUrl;
        }

        formsData.push({
            name: "默认形态", // Or "Default"
            description: "初始形态",
            appearance: seriesCharacter.appearance,
            clothing: seriesCharacter.clothing,
            colors: seriesCharacter.colors,
            order: 0,
            images: formImages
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

            // If this form is marked as default in series, use it as default
            if (formData.isDefault) {
                updatedDefaultFormId = existingForm.id;
            } else if (!updatedDefaultFormId && formData.order === 0) {
                // Fallback: if no default marked, use first form (order 0)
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

            // If this form is marked as default in series, use it as default
            if (formData.isDefault) {
                updatedDefaultFormId = newForm.id;
            } else if (!updatedDefaultFormId && formData.order === 0) {
                // Fallback: if no default marked, use first form (order 0)
                updatedDefaultFormId = newForm.id;
            }
        }
    }

    // Clean up forms that are no longer in the series character
    // Delete any existing forms that weren't processed (i.e., not in series anymore)
    const formsToDelete = existingForms.filter(f => !processedFormIds.includes(f.id));
    if (formsToDelete.length > 0) {
        await tx.characterForm.deleteMany({
            where: {
                id: { in: formsToDelete.map(f => f.id) }
            }
        });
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
    } else {
        console.warn(`[character-sync] No default form set for character ${episodeCharacterId}!`);
    }

    return processedFormIds;
}
