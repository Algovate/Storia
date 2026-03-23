import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { transformCharacter } from "@/lib/characters/utils";
import { handleApiError, successResponse, getRouteParams, notFoundResponse } from "@/lib/api/utils";
import { analyzeCharacter } from "@/lib/ai/story/characterAnalysis";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

// POST /api/episodes/[id]/characters - Create a new character with AI extraction
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await getRouteParams(params);
        
        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;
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
                    storyRole: extracted.storyRole || "SUPPORTING",
                    personality: extracted.personality ?? null,
                };
                console.log(`[Character Create] Extracted character details:`, characterData);
            } catch (err) {
                console.error(`[Character Create] AI extraction failed, using defaults:`, err);
            }
        }

        // Create character in database with default form atomically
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
                forms: {
                    create: {
                        name: "默认形态",
                        description: "初始形态",
                        appearance: characterData.appearance,
                        clothing: characterData.clothing,
                        colors: characterData.colors,
                        personality: characterData.personality,
                        order: 0,
                    }
                }
            },
            include: {
                forms: true, // We know we just created one
            },
        });

        // Phase 2: Link default form ID
        if (character.forms && character.forms.length > 0) {
            const defaultForm = character.forms[0];
            await prisma.character.update({
                where: { id: character.id },
                data: { defaultFormId: defaultForm.id } as any
            });
        }

        // Fetch updated character with forms
        const updatedCharacter = await prisma.character.findUnique({
            where: { id: character.id },
            include: {
                defaultForm: true,
                forms: {
                    include: {
                        // referenceImages: true,
                    },
                    orderBy: [
                        { order: "asc" },
                        { name: "asc" },
                    ],
                },
            } as any,
        });

        return successResponse(transformCharacter(updatedCharacter!));
    } catch (error) {
        return handleApiError(error, "create character");
    }
}
