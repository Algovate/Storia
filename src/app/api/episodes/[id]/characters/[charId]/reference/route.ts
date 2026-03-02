import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import { AsyncTaskType, Prisma } from "@prisma/client";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/api/utils";
import { getStyleContext } from "@/lib/style/composer";
import type { RepresentationType } from "@/lib/style/profiles";
import { loadStyleReferenceImages } from "@/lib/tasks/handlers/image/utils";

const confirmReferenceSchema = z.object({
    isConfirmed: z.boolean(),
    imageId: z.string().optional(), // Optional: specify which image to confirm
});

const generateReferenceSchema = z.object({
    regenerate: z.boolean().optional(),
    // Optional: allow passing latest appearance data from frontend
    appearance: z.string().optional(),
    clothing: z.string().optional(),
    colors: z.string().optional(),
    characterName: z.string().optional(),
    improvementNote: z.string().optional(),
    dryRun: z.boolean().optional(),
    formId: z.string().optional(), // New: target specific form
    generateAllForms: z.boolean().optional(), // Generate references for all forms when no formId is provided
});

type CharacterWithDefaultForm = Prisma.CharacterGetPayload<{
    include: { defaultForm: true }
}>;

// POST /api/episodes/[id]/characters/[charId]/reference - Generate reference image (async)
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: episodeId, charId } = await getRouteParams(params);

        const body = await request.json().catch(() => ({})); // Allow empty body for backward compatibility
        const requestData = generateReferenceSchema.parse(body);

        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
            include: {
                defaultForm: true,
                forms: true,
            },
        });

        if (!character) {
            // Check if character exists with different episodeId
            const anyChar = await prisma.character.findUnique({
                where: { id: charId },
                select: { id: true, episodeId: true, name: true }
            });

            if (anyChar) {
                return new Response(
                    JSON.stringify({ error: "角色属于不同的剧集，请刷新页面重新加载数据" }),
                    { status: 404, headers: { "Content-Type": "application/json" } }
                );
            } else {
                return new Response(
                    JSON.stringify({ error: "角色不存在，可能已被删除。请刷新页面重新加载数据" }),
                    { status: 404, headers: { "Content-Type": "application/json" } }
                );
            }
        }


        // Fetch episode with series to get imageGenModel setting and series style reference images
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                series: {
                    select: {
                        styleReferenceImages: true,
                        imageGenModel: true,
                        colorPalette: true,
                        lightingStyle: true,
                        textureStyle: true,
                        globalNegativePrompt: true,
                        styleLocks: true,
                        stylePreset: true,
                        styleDetail: true,
                        cinematicStyle: true,
                        toneGuideline: true,
                    },
                },
            },
        });

        // Use appearance data from request body if provided (latest from frontend),
        // otherwise fall back to database values (backward compatibility)
        const appearance = requestData.appearance !== undefined ? requestData.appearance : character.appearance;
        const clothing = requestData.clothing !== undefined ? requestData.clothing : character.clothing;
        const colors = requestData.colors !== undefined ? requestData.colors : character.colors;
        const characterName = requestData.characterName !== undefined ? requestData.characterName : character.name;
        const improvementNote = requestData.improvementNote;

        // Find style reference images
        // Priority: 1. Series-level style reference images, 2. Episode-level confirmed character images
        let styleReferenceImageUrls: string[] | undefined;
        let styleRefCharId: string | undefined;

        // 1. First, try to use series-level style reference images
        if (episode?.series?.styleReferenceImages) {
            try {
                // Check if it's already an object (if Prisma handles Json) or string
                let seriesRefImages: Array<{ imageUrl: string; thumbnailUrl?: string | null }> | null = null;
                if (typeof episode.series.styleReferenceImages === 'string') {
                    seriesRefImages = JSON.parse(episode.series.styleReferenceImages);
                } else if (Array.isArray(episode.series.styleReferenceImages)) {
                    seriesRefImages = episode.series.styleReferenceImages as any;
                }

                if (seriesRefImages && seriesRefImages.length > 0) {
                    styleReferenceImageUrls = seriesRefImages.map(img => img.imageUrl);
                }
            } catch (e) {
                console.warn("Failed to parse series styleReferenceImages:", e);
            }
        }

        // 2. If no series reference images, fall back to episode-level logic
        if (!styleReferenceImageUrls || styleReferenceImageUrls.length === 0) {
            const allCharacters = await prisma.character.findMany({
                where: { episodeId },
                include: {
                    defaultForm: true
                },
            });

            // Helper: Get ALL confirmed images for a character (from new direct fields)
            const getConfirmedImages = (c: CharacterWithDefaultForm) => {
                const f = c.defaultForm;
                if (!f) return [];
                const imgs = [];
                if (f.faceSheetImageUrl) imgs.push({ imageUrl: f.faceSheetImageUrl });
                if (f.threeViewImageUrl) imgs.push({ imageUrl: f.threeViewImageUrl });
                return imgs;
            };

            // Try to find Main Character with confirmed images
            if (!character.isMain) {
                const mainChar = allCharacters.find(c => c.isMain && c.id !== charId);
                if (mainChar) {
                    const imgs = getConfirmedImages(mainChar);
                    if (imgs.length > 0) {
                        styleReferenceImageUrls = imgs.map(img => img.imageUrl);
                        styleRefCharId = mainChar.id;
                    }
                }
            }

            // If no main char ref found, use ANY other confirmed character
            if (!styleReferenceImageUrls || styleReferenceImageUrls.length === 0) {
                const otherChar = allCharacters.find(c => c.id !== charId && getConfirmedImages(c).length > 0);
                if (otherChar) {
                    const imgs = getConfirmedImages(otherChar);
                    if (imgs.length > 0) {
                        styleReferenceImageUrls = imgs.map(img => img.imageUrl);
                        styleRefCharId = otherChar.id;
                    }
                }
            }
        }

        // --- DRY RUN LOGIC START ---
        if (requestData.dryRun) {
            if (!episode) {
                return notFoundResponse("Episode");
            }

            // 1. Resolve Style Context
            const styleContext = getStyleContext({
                ...episode,
                representationType: episode.representationType as RepresentationType,
                series: episode.series
            });

            // 2. Load style reference images (using the same logic as above)
            const styleReferenceImageDataArray = await loadStyleReferenceImages(
                episode.styleReferenceImages as string | null,
                episode.series?.styleReferenceImages as any, // Type adaptation
                styleReferenceImageUrls,
                undefined,
                "character-dry-run"
            );

            // Fix: Prepend Data URI scheme to raw base64 data to prevent 431 Request Header Fields Too Large error
            const processedStyleReferenceImages = styleReferenceImageDataArray.map(img =>
                img.startsWith("data:") ? img : `data:image/png;base64,${img}`
            );

            // 3. Prepare generation context
            const { prepareCharacterGenerationContext } = await import("@/lib/ai/imageGenerator");
            const context = await prepareCharacterGenerationContext(
                characterName,
                appearance,
                clothing,
                colors,
                styleContext,
                processedStyleReferenceImages.length > 0 ? processedStyleReferenceImages : undefined,
                episode.series?.imageGenModel || undefined,
                improvementNote,
                {
                    outputInstruction: "Create a detailed face close-up character reference sheet. Focus on facial features and expression. Front view portrait. High quality."
                }
            );

            return successResponse({
                dryRun: true,
                prompt: context.prompt,
                systemPrompt: "注意：角色生成包含两个步骤。\n步骤 1 (当前预览): 生成角色面部特写 (Face Sheet)。\n步骤 2: 基于生成的面部特写，生成角色三视图 (Three-View Sheet)。此步骤将自动执行，并使用步骤 1 的结果作为参考图以保持一致性。",
                model: context.model,
                referenceImages: context.referenceImages,
                inputs: context.inputs,

                // Metadata for dry run display
                mediaType: 'image' as const,
                metadata: {
                    episodeTitle: episode.name,
                    characterName: characterName,
                    generationType: '角色参考图生成',
                    imageType: '面部特写 (Face Sheet)',
                }
            });
        }
        // --- DRY RUN LOGIC END ---

        // If appearance data was provided in request, update the character or FORM in database first
        // This ensures the database is in sync with what we're generating
        if (requestData.appearance !== undefined || requestData.clothing !== undefined || requestData.colors !== undefined || requestData.characterName !== undefined) {

            if (requestData.formId) {
                // Update specific FORM
                // First verify form exists and belongs to character
                const form = await prisma.characterForm.findFirst({
                    where: { id: requestData.formId, characterId: charId }
                });

                if (form) {
                    await prisma.characterForm.update({
                        where: { id: requestData.formId },
                        data: {
                            ...(requestData.appearance !== undefined && { appearance }),
                            ...(requestData.clothing !== undefined && { clothing }),
                            ...(requestData.colors !== undefined && { colors }),
                            // Note: Character forms usually have their own name field, but if characterName 
                            // is passed it might be for the prompt, not necessarily renaming the form.
                            // Form names are usually "Form 1", "Battle Mode", etc.
                            // We generally don't rename the form based on prompt char name unless explicitly desired.
                            // For now, let's NOT update form name from characterName to avoid overwriting "Battle Mode" with "Hero Name".
                        }
                    });
                } else {
                    console.warn(`Form ${requestData.formId} not found for character ${charId}, skipping DB update`);
                }
            } else {
                // Legacy: Update main CHARACTER
                await prisma.character.update({
                    where: { id: charId },
                    data: {
                        ...(requestData.appearance !== undefined && { appearance }),
                        ...(requestData.clothing !== undefined && { clothing }),
                        ...(requestData.colors !== undefined && { colors }),
                        ...(requestData.characterName !== undefined && { name: characterName }),
                    },
                });
            }
        }

        const generateAllForms = !!requestData.generateAllForms && !requestData.formId;

        const createTask = async (payload: {
            targetFormId?: string;
            targetAppearance: string;
            targetClothing: string;
            targetColors: string;
            targetCharacterName: string;
            hasExistingRef: boolean;
        }) => prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.IMAGE_GENERATION,
                status: "PENDING",
                metadata: JSON.stringify({
                    subType: "CHARACTER_REF",
                    characterId: charId,
                    characterName: payload.targetCharacterName,
                    appearance: payload.targetAppearance,
                    clothing: payload.targetClothing,
                    colors: payload.targetColors,
                    improvementNote,
                    styleReferenceImageUrls,
                    styleRefCharId,
                    isMain: character.isMain,
                    hasExistingRef: payload.hasExistingRef,
                    imageGenModel: episode?.series?.imageGenModel || undefined,
                    imageType: "three_view",
                    formId: payload.targetFormId,
                }),
            },
        });

        if (generateAllForms) {
            const forms = character.forms || [];
            if (forms.length === 0) {
                const task = await createTask({
                    targetAppearance: appearance,
                    targetClothing: clothing,
                    targetColors: colors,
                    targetCharacterName: characterName,
                    hasExistingRef: !!(
                        character.defaultForm &&
                        (character.defaultForm.faceSheetImageUrl || character.defaultForm.threeViewImageUrl)
                    ),
                });
                return successResponse({
                    taskId: task.id,
                    taskIds: [task.id],
                    generatedForms: 1,
                    message: "Character reference generation started",
                }, 202);
            }

            const tasks = await Promise.all(
                forms.map((form) =>
                    createTask({
                        targetFormId: form.id,
                        targetAppearance: form.appearance || appearance,
                        targetClothing: form.clothing || clothing,
                        targetColors: form.colors || colors,
                        targetCharacterName: characterName,
                        hasExistingRef: !!(form.faceSheetImageUrl || form.threeViewImageUrl),
                    })
                )
            );

            return successResponse({
                taskId: tasks[0]?.id,
                taskIds: tasks.map((t) => t.id),
                generatedForms: tasks.length,
                message: "Character reference generation started for all forms",
            }, 202);
        }

        // Single task mode (legacy/default with optional specific formId)
        const task = await createTask({
            targetFormId: requestData.formId,
            targetAppearance: appearance,
            targetClothing: clothing,
            targetColors: colors,
            targetCharacterName: characterName,
            hasExistingRef: !!(
                character.defaultForm &&
                (character.defaultForm.faceSheetImageUrl || character.defaultForm.threeViewImageUrl)
            ),
        });

        return successResponse(
            {
                taskId: task.id,
                taskIds: [task.id],
                generatedForms: 1,
                message: "Character reference generation started",
            },
            202
        );
    } catch (error) {
        return handleApiError(error, "generate reference image");
    }
}

// PATCH /api/episodes/[id]/characters/[charId]/reference - Confirm/Unconfirm reference image
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: episodeId, charId } = await getRouteParams(params);
        const body = await request.json();
        const { isConfirmed, imageId } = confirmReferenceSchema.parse(body);

        // In new system, presence of image URL implies it's the active one.
        // "Confirm" essentially just triggers the check for episode readiness.

        if (isConfirmed) {
            const allCharacters = await prisma.character.findMany({
                where: { episodeId },
                include: {
                    defaultForm: true
                },
            });

            // Check if ALL characters have AT LEAST ONE confirmed image (one of the valid fields set)
            const allConfirmed = allCharacters.every(c => {
                const f = c.defaultForm;
                if (!f) return false;
                return !!(f.faceSheetImageUrl ||
                    f.threeViewImageUrl);
            });

            if (allConfirmed) {
                await prisma.episode.update({
                    where: { id: episodeId },
                    data: { status: "REF_READY" },
                });
            }
        }

        return successResponse({
            referenceImage: {
                id: imageId || "unknown", // mimic ID
                isConfirmed: isConfirmed
            },
            message: isConfirmed ? "Reference image confirmed" : "Confirmation removed",
        });
    } catch (error) {
        return handleApiError(error, "update reference image");
    }
}

// DELETE /api/episodes/[id]/characters/[charId]/reference?imageId=xxx - Delete unconfirmed reference image
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: episodeId, charId } = await getRouteParams(params);
        const { searchParams } = new URL(request.url);
        const imageId = searchParams.get("imageId");

        if (!imageId) {
            return new Response(JSON.stringify({ error: "imageId is required" }), {
                status: 400,
                headers: { "Content-Type": "application/json" },
            });
        }

        // Map imageId (which is now imageType or generic ID) to field
        const typeToFieldMap: Record<string, string> = {
            sheet: "faceSheetImageUrl",
            three_view: "threeViewImageUrl",
        };
        const fieldName = typeToFieldMap[imageId];
        if (!fieldName) {
            return new Response(JSON.stringify({ error: `invalid imageId: ${imageId}` }), {
                status: 400,
                headers: { "Content-Type": "application/json" },
            });
        }

        const character = await prisma.character.findUnique({
            where: { id: charId },
            include: { defaultForm: true }
        });

        if (character?.defaultForm) {
            await prisma.characterForm.update({
                where: { id: character.defaultForm.id },
                data: {
                    [fieldName]: null
                }
            });
        }

        return successResponse({
            message: "Reference image deleted successfully",
            imageId,
        });
    } catch (error) {
        return handleApiError(error, "delete reference image");
    }
}
