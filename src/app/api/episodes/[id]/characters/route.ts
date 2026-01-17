import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { transformCharacter } from "@/lib/characters/utils";
import { handleApiError, successResponse, getRouteParams, notFoundResponse } from "@/lib/api/utils";
import { analyzeCharacter } from "@/lib/ai/analyzeCharacter";
import { recommendVoicesBatch, VoiceRecommendParams } from "@/lib/voice/recommender";
import { voiceIdToVoiceConfig } from "@/lib/characters/utils";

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
                referenceImages: true,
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
                const voiceConfig = voiceIdToVoiceConfig(voice.voiceId);
                await prisma.character.update({
                    where: { id: character.id },
                    data: {
                        voiceId: voice.voiceId,
                        voiceConfig: JSON.stringify(voiceConfig),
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

        // Fetch updated character
        const updatedCharacter = await prisma.character.findUnique({
            where: { id: character.id },
            include: { referenceImages: true },
        });

        return successResponse(transformCharacter(updatedCharacter!));
    } catch (error) {
        return handleApiError(error, "create character");
    }
}
