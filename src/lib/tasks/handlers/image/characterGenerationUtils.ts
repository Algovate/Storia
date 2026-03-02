
import prisma from "@/lib/infra/db";
import { saveImageWithThumbnail } from "./utils";
import type { AsyncTask } from "@prisma/client";
import { getEpisodeStyleContext } from "./utils";

/**
 * Ensures a target form ID exists for the character.
 * If formId is provided, returns it.
 * If not, tries to find default form or creates a new one.
 */
export async function ensureTargetForm(
    character: any,
    metadataFormId?: string
): Promise<string> {
    let targetFormId = metadataFormId;
    if (targetFormId) return targetFormId;

    // Fallback to default form logic
    targetFormId = character.defaultFormId;

    // If still no default form (should be rare if earlier checks passed, but safe to handle)
    if (!targetFormId) {
        const newForm = await prisma.characterForm.create({
            data: {
                characterId: character.id,
                name: "默认形态",
                description: "初始形态",
                appearance: character.appearance,
                clothing: character.clothing,
                colors: character.colors,
                personality: character.personality || null,
                order: 0,
            }
        });
        targetFormId = newForm.id;
        // Link as default
        await prisma.character.update({
            where: { id: character.id },
            data: { defaultFormId: targetFormId } as any
        });
    }

    if (!targetFormId) throw new Error("Failed to resolve Target Form ID");
    return targetFormId;
}

/**
 * Generates a Three-View reference sheet based on an existing Face Sheet.
 * Used for sequential generation workflow.
 */
export async function generateAndSaveThreeView(params: {
    characterName: string;
    appearance: string;
    clothing: string;
    colors: string;
    episode: any;
    faceSheetImageData: string;
    imageGenModel?: string;
    improvementNote?: string;
    task: AsyncTask;
    characterId: string;
    isMain?: boolean;
    metadata: Record<string, unknown>;
}): Promise<string | null> {
    try {
        console.log("[generateAndSaveThreeView] Generating consistent Three-View from Face Sheet...");

        const { generateReferenceImage: genRef } = await import("@/lib/ai/imageGenerator");

        // Use the just-generated Face as a CHARACTER REFERENCE
        const threeViewResult = await genRef(
            params.characterName,
            params.appearance,
            params.clothing,
            params.colors,
            getEpisodeStyleContext(params.episode),
            [params.faceSheetImageData], // Pass the face base64 as reference
            params.imageGenModel,
            params.improvementNote,
            params.task.episodeId,
            {
                referenceType: "character",
                outputInstruction: "Create a professional character design sheet including three views: Front view, Side view, and Back view. Full body character reference. Maintain character consistency with the reference image."
            }
        );

        if (threeViewResult && threeViewResult.imageData) {
            // Save the Three-View
            const threeViewSaveRes = await saveImageWithThumbnail(
                threeViewResult.imageData,
                params.characterId,
                "ref_3view_",
                "processCharacterRefTask_3View"
            );

            // Save secondary artifact
            try {
                const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
                const batchId = (params.metadata.batchId as string | undefined) || undefined;

                await ImageArtifactService.saveImageArtifact({
                    artifactType: "CHARACTER_REFERENCE",
                    resourceId: params.characterId as string,
                    resourceType: "character",
                    imageUrl: threeViewSaveRes.savedImageUrl,
                    thumbnailUrl: threeViewSaveRes.thumbnailUrl || null,
                    prompt: threeViewResult.prompt || null,
                    model: params.imageGenModel || null,
                    metadata: {
                        imageType: "three_view",
                        isMain: params.isMain || false,
                        improvementNote: params.improvementNote,
                        generatedFromFaceSheet: true
                    },
                    episodeId: params.task.episodeId,
                    seriesId: params.episode.seriesId || null,
                    batchId: batchId || null,
                    setActive: false,
                });
            } catch (e) {
                console.warn("Failed to save three-view artifact", e);
            }

            return threeViewSaveRes.savedImageUrl;
        }
    } catch (error) {
        console.error("[generateAndSaveThreeView] Failed to generate consistent three-view:", error);
    }
    return null;
}
