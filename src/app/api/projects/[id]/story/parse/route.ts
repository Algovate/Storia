import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { parseStory } from "@/lib/gemini";
import { detectComicMode } from "@/lib/comicModeDetector";
import { z } from "zod";
import {
    getProjectId,
    handleApiError,
    successResponse,
    notFoundResponse,
    errorResponse,
} from "@/lib/apiUtils";
import { transformCharacters } from "@/lib/characterUtils";
import { recommendTopVoice, getDefaultVoiceByGender } from "@/lib/voiceRecommender";
import { voiceIdToVoiceConfig } from "@/lib/characterUtils";

const parseStorySchema = z.object({
    rawText: z.string().min(10, "故事内容至少需要10个字符"),
});

// POST /api/projects/[id]/story/parse - Parse story and create scenes/panels
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const body = await request.json();
        const { rawText } = parseStorySchema.parse(body);

        const project = await prisma.project.findUnique({
            where: { id: projectId },
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        // Detect comic mode
        let detectedComicMode = "normal";
        try {
            const modeDetection = await detectComicMode(rawText);
            detectedComicMode = modeDetection.mode;
            console.log(`Comic mode: ${detectedComicMode} (${modeDetection.confidence})`);
        } catch (err) {
            console.error("Comic mode detection failed:", err);
        }

        // Parse story
        let parsedData;
        try {
            parsedData = await parseStory(rawText);
        } catch (err) {
            console.error("Story parsing failed:", err);
            return errorResponse("故事解析失败，请检查内容后重试", 422);
        }

        // Clear existing data
        await prisma.story.deleteMany({ where: { projectId } });
        await prisma.character.deleteMany({ where: { projectId } });
        await prisma.panel.deleteMany({ where: { projectId } });

        // Create story
        const story = await prisma.story.create({
            data: { projectId, rawText },
        });

        // Create characters
        const characters = await Promise.all(
            parsedData.characters.map((char: {
                name: string;
                description: string;
                appearance: string;
                clothing: string;
                colors: string[] | string;
                gender?: string;
                ageRange?: string;
                profession?: string;
                storyRole?: string;
                personality?: string;
            }, index: number) =>
                prisma.character.create({
                    data: {
                        projectId,
                        name: char.name,
                        description: char.description,
                        appearance: char.appearance,
                        clothing: char.clothing,
                        colors: Array.isArray(char.colors) ? char.colors.join(", ") : (char.colors || ""),
                        isMain: index === 0,
                        gender: char.gender || null,
                        ageRange: char.ageRange || null,
                        profession: char.profession || null,
                        storyRole: char.storyRole || null,
                        personality: char.personality || null,
                    },
                })
            )
        );

        // Auto-configure voice for each character
        console.log(`[Story Parse] Auto-configuring voices for ${characters.length} characters...`);
        await Promise.all(
            characters.map(async (char) => {
                try {
                    // Get parsed character data for AI recommendation
                    const parsedChar = parsedData.characters.find(
                        (c: { name: string }) => c.name === char.name
                    );

                    // Try AI recommendation first
                    const recommendation = await recommendTopVoice({
                        name: char.name,
                        gender: char.gender,
                        ageRange: char.ageRange,
                        personality: char.personality || parsedChar?.personality,
                        description: `${char.appearance} ${char.clothing}`,
                        role: char.storyRole,
                    });

                    // Use AI recommendation or fallback to gender-based default
                    const voice = recommendation || getDefaultVoiceByGender(char.gender);
                    const voiceConfig = voiceIdToVoiceConfig(voice.voiceId);

                    // Update character with voice configuration
                    await prisma.character.update({
                        where: { id: char.id },
                        data: {
                            voiceId: voice.voiceId,
                            voiceConfig: JSON.stringify(voiceConfig),
                        },
                    });

                    console.log(`[Story Parse] Configured voice for ${char.name}: ${voice.voiceName} (${voice.reason})`);
                } catch (error) {
                    console.error(`[Story Parse] Failed to configure voice for ${char.name}:`, error);
                    // Continue with other characters even if one fails
                }
            })
        );

        // Fetch updated characters with voice config
        const updatedCharacters = await prisma.character.findMany({
            where: { projectId },
            include: { referenceImage: true },
        });

        // Create scenes and panels
        let panelOrder = 0;
        for (let i = 0; i < parsedData.scenes.length; i++) {
            const sceneData = parsedData.scenes[i];

            const scene = await prisma.scene.create({
                data: {
                    storyId: story.id,
                    order: i,
                    description: sceneData.description,
                    mood: sceneData.mood,
                    setting: sceneData.setting,
                },
            });

            for (const panelData of sceneData.panels) {
                // Ensure dialogue and narration are mutually exclusive
                // If both exist, prefer dialogue (character speech takes precedence)
                const dialogue = panelData.dialogue || null;
                const narration = (!dialogue && panelData.narration) ? panelData.narration : null;

                await prisma.panel.create({
                    data: {
                        projectId,
                        sceneId: scene.id,
                        order: panelOrder++,
                        action: panelData.action,
                        emotion: panelData.emotion,
                        cameraType: panelData.cameraType,
                        cameraAngle: panelData.cameraAngle || "eye-level",
                        rhythmTag: panelData.rhythmTag || "normal",
                        dialogue,
                        narration,
                        // New AI-generated fields
                        videoDuration: panelData.videoDuration || 5,
                        transitionType: panelData.transitionType || "cut",
                        cameraMotion: panelData.cameraMotion || "static",
                    },
                });
            }
        }

        // Update project
        await prisma.project.update({
            where: { id: projectId },
            data: { status: "STORY_READY", comicMode: detectedComicMode },
        });

        // Return complete data
        const completeStory = await prisma.story.findUnique({
            where: { id: story.id },
            include: {
                scenes: {
                    orderBy: { order: "asc" },
                    include: {
                        panels: { orderBy: { order: "asc" } },
                    },
                },
            },
        });

        return successResponse({
            story: completeStory,
            characters: transformCharacters(updatedCharacters),
            message: `成功解析 ${parsedData.scenes.length} 个场景，${panelOrder} 个分镜`,
        });
    } catch (error) {
        return handleApiError(error, "parse story");
    }
}
