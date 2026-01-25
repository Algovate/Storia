import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { transformCharacter } from "@/lib/characters/utils";
import { handleApiError, successResponse, getRouteParams, notFoundResponse } from "@/lib/api/utils";
import { analyzeCharacter } from "@/lib/ai/analyzeCharacter";
import { recommendVoicesBatch, VoiceRecommendParams } from "@/lib/voice/recommender";
import { referenceImagesQuery } from "@/lib/infra/queryBuilders";

// POST /api/episodes/[id]/characters - Create a new character with AI extraction
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await getRouteParams(params);
        const body = await request.json();
        const { name: characterName, referenceImageUrl } = body;

        if (!characterName || typeof characterName !== "string" || !characterName.trim()) {
            return successResponse({ error: "请输入角色名称" }, 400);
        }

        const trimmedName = characterName.trim();

        // Fetch episode and story text
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: { story: true },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        let characterData = {
            name: trimmedName,
            description: "",
            appearance: "",
            clothing: "",
            colors: "",
            gender: "unknown" as string | null,
            ageRange: "unknown" as string | null,
            profession: null as string | null,
            storyRole: "SUPPORTING" as string | null,
            personality: null as string | null,
        };

        // If story exists, use AI to extract character details
        if (episode.story?.rawText) {
            try {
                console.log(`[Character Create] Analyzing character "${trimmedName}" from story...`);
                const extracted = await analyzeCharacter(episode.story.rawText, trimmedName);
                characterData = {
                    name: extracted.name || trimmedName,
                    description: extracted.description || "",
                    appearance: extracted.appearance || "",
                    clothing: extracted.clothing || "",
                    colors: extracted.colors || "",
                    gender: extracted.gender || "unknown",
                    ageRange: extracted.ageRange || "unknown",
                    profession: extracted.profession,
                    storyRole: extracted.storyRole || "SUPPORTING",
                    personality: extracted.personality,
                };
                console.log(`[Character Create] Extracted character details:`, characterData);
            } catch (err) {
                console.error(`[Character Create] AI extraction failed, using defaults:`, err);
            }
        }

        // Create character in database
        const character = await prisma.character.create({
            data: {
                episodeId,
                name: characterData.name,
                description: characterData.description,
                gender: characterData.gender,
                ageRange: characterData.ageRange,
                storyRole: characterData.storyRole,
                isMain: false,
                appearance: characterData.appearance,
                clothing: characterData.clothing,
                colors: characterData.colors,
                personality: characterData.personality,
                profession: characterData.profession,
            },
            include: {
                referenceImages: referenceImagesQuery(),
            },
        });

        // Auto-configure voice
        try {
            const voiceParams: VoiceRecommendParams[] = [{
                name: character.name,
                gender: character.gender,
                ageRange: character.ageRange,
                personality: character.personality,
                description: `${character.appearance} ${character.clothing}`,
                role: character.storyRole,
            }];

            const voiceRecommendations = await recommendVoicesBatch(voiceParams);
            const voice = voiceRecommendations[character.name];

            if (voice) {
                await prisma.character.update({
                    where: { id: character.id },
                    data: {
                        voiceConfig: JSON.stringify({ voiceId: voice.voiceId }),
                    },
                });
                console.log(`[Character Create] Voice: ${character.name} → ${voice.voiceName} (${voice.reason})`);
            }
        } catch (err) {
            console.error(`[Character Create] Voice recommendation failed:`, err);
        }

        // If referenceImageUrl is provided, create a reference image record
        if (referenceImageUrl) {
            try {
                await prisma.referenceImage.create({
                    data: {
                        characterId: character.id,
                        imageUrl: referenceImageUrl,
                        imageType: "sheet",
                        isConfirmed: false,
                    },
                });
            } catch (err) {
                console.error(`[Character Create] Failed to create reference image:`, err);
                // Don't fail the whole request if image creation fails
            }
        }

        // Create default form for the new character
        try {
            await prisma.characterForm.create({
                data: {
                    characterId: character.id,
                    name: "default",
                    description: "Default form (migrated from existing character data)",
                    appearance: character.appearance,
                    clothing: character.clothing,
                    colors: character.colors,
                    isDefault: true,
                    order: 0,
                },
            });
        } catch (err) {
            console.error(`[Character Create] Failed to create default form:`, err);
            // Don't fail the whole request if form creation fails
        }

        // Fetch updated character with forms
        const updatedCharacter = await prisma.character.findUnique({
            where: { id: character.id },
            include: {
                referenceImages: referenceImagesQuery(),
                forms: {
                    include: {
                        referenceImages: true,
                    },
                    orderBy: [
                        { isDefault: "desc" },
                        { order: "asc" },
                        { name: "asc" },
                    ],
                },
            },
        });

        return successResponse(transformCharacter(updatedCharacter!));
    } catch (error) {
        return handleApiError(error, "create character");
    }
}
