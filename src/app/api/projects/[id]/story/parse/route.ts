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
import { transformCharacters, voiceIdToVoiceConfig } from "@/lib/characterUtils";
import { recommendVoicesBatch, VoiceRecommendParams } from "@/lib/voiceRecommender";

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
        console.time("story-parse-total");

        // Prepare promises for parallel execution
        const comicModePromise = detectComicMode(rawText)
            .then(result => {
                console.log(`Comic mode: ${result.mode} (${result.confidence})`);
                return result.mode;
            })
            .catch(err => {
                console.error("Comic mode detection failed:", err);
                return "normal"; // Fallback
            });

        // Parse story with target duration from project config
        const narrationPreference = (project.narrationPreference === "auto" ||
            project.narrationPreference === "low" ||
            project.narrationPreference === "none")
            ? project.narrationPreference as "auto" | "low" | "none"
            : "auto";
        const targetDuration = project.targetDuration || 180;

        const parseStoryPromise = parseStory(rawText, {
            narrationPreference,
            targetDuration,
        }).catch(err => {
            console.error("Story parsing failed:", err);
            throw err; // Re-throw to be caught by Promise.all or handled below
        });

        // Execute in parallel
        console.time("ai-parallel-tasks");
        const [detectedComicMode, parsedData] = await Promise.all([
            comicModePromise,
            parseStoryPromise
        ]);
        console.timeEnd("ai-parallel-tasks");

        if (!parsedData) {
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

        // Auto-configure voice for each character using batch recommendation (single AI call)
        console.log(`[Story Parse] Auto-configuring voices for ${characters.length} characters...`);
        const startTime = Date.now();

        // Build params for batch recommendation
        const voiceParams: VoiceRecommendParams[] = characters.map(char => {
            const parsedChar = parsedData.characters.find(
                (c: { name: string; personality?: string }) => c.name === char.name
            );
            return {
                name: char.name,
                gender: char.gender,
                ageRange: char.ageRange,
                personality: char.personality || parsedChar?.personality,
                description: `${char.appearance} ${char.clothing}`,
                role: char.storyRole,
            };
        });

        // Get batch recommendations (single AI call for all characters)
        const voiceRecommendations = await recommendVoicesBatch(voiceParams);

        // Update all characters with their voice configurations
        await Promise.all(
            characters.map(async (char) => {
                const voice = voiceRecommendations[char.name];
                if (voice) {
                    const voiceConfig = voiceIdToVoiceConfig(voice.voiceId);
                    await prisma.character.update({
                        where: { id: char.id },
                        data: {
                            voiceId: voice.voiceId,
                            voiceConfig: JSON.stringify(voiceConfig),
                        },
                    });
                    console.log(`[Story Parse] Voice: ${char.name} → ${voice.voiceName} (${voice.reason})`);
                }
            })
        );

        console.log(`[Story Parse] Voice configuration completed in ${Date.now() - startTime}ms`);

        // Fetch updated characters with voice config
        const updatedCharacters = await prisma.character.findMany({
            where: { projectId },
            include: { referenceImage: true },
        });

        // Create scenes and panels
        let panelOrder = 0;
        for (let i = 0; i < parsedData.scenes.length; i++) {
            const sceneData = parsedData.scenes[i];
            const sceneEvidenceRefs = Array.isArray(sceneData.evidenceRefs)
                ? JSON.stringify(sceneData.evidenceRefs)
                : (typeof sceneData.evidenceRefs === "string" ? JSON.stringify([sceneData.evidenceRefs]) : null);

            const scene = await prisma.scene.create({
                data: {
                    storyId: story.id,
                    order: i,
                    name: sceneData.name || `场景 ${i + 1}`,
                    description: sceneData.description,
                    mood: sceneData.mood,
                    setting: sceneData.setting,
                    evidenceRefs: sceneEvidenceRefs,
                    evidenceNote: sceneData.evidenceNote || null,
                    sceneReason: sceneData.sceneReason || null,
                },
            });

            for (const panelData of sceneData.panels) {
                const panelEvidenceRefs = Array.isArray(panelData.evidenceRefs)
                    ? JSON.stringify(panelData.evidenceRefs)
                    : (typeof panelData.evidenceRefs === "string" ? JSON.stringify([panelData.evidenceRefs]) : null);
                // Ensure dialogue and narration are mutually exclusive
                // If both exist, prefer dialogue (character speech takes precedence)
                const dialogue = panelData.dialogue || null;
                const narration = (!dialogue && panelData.narration && narrationPreference !== "none")
                    ? panelData.narration
                    : null;

                await prisma.panel.create({
                    data: {
                        projectId,
                        sceneId: scene.id,
                        order: panelOrder++,
                        action: panelData.action,
                        evidenceRefs: panelEvidenceRefs,
                        shotReason: panelData.shotReason || null,
                        emotion: panelData.emotion,
                        cameraType: panelData.cameraType,
                        // Video parameters - use defaults, AI Director will optimize later
                        cameraAngle: "eye-level",
                        rhythmTag: "normal",
                        dialogue,
                        narration,
                        videoDuration: 5,        // Default 5 seconds, AI Director will optimize
                        transitionType: "cut",   // Default cut, AI Director will optimize
                        cameraMotion: "static",  // Default static, AI Director will optimize

                        // Enhanced constraints from AI
                        charactersOnScreen: Array.isArray(panelData.charactersOnScreen)
                            ? JSON.stringify(panelData.charactersOnScreen)
                            : null,
                        characterConstraints: panelData.characterConstraints
                            ? JSON.stringify(panelData.characterConstraints)
                            : null,
                        promptConstraints: panelData.promptConstraints
                            ? JSON.stringify(panelData.promptConstraints)
                            : null,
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
        console.timeEnd("story-parse-total");
        return handleApiError(error, "parse story");
    }
}
