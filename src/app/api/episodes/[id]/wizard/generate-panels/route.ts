import { NextRequest } from "next/server";
import { getEpisodeId, handleApiError, successResponse } from "@/lib/api/utils";
import prisma from "@/lib/infra/db";
import { StoryService } from "@/lib/episode/services/storyService";
import { convertWizardData } from "@/lib/wizard/typeConversion";
import type { AnalyzedCharacter, AnalyzedScene } from "@/lib/ai/story/types";
import type { ScriptBeat } from "@/types/script";

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const { storyText, characters, beats, scenes } = await request.json();

        if (!storyText || typeof storyText !== "string") {
            return successResponse({ error: "故事内容不能为空" }, 400);
        }

        if (!scenes || !Array.isArray(scenes) || scenes.length === 0) {
            return successResponse({ error: "至少需要一个场景" }, 400);
        }

        // Verify episode exists
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: { id: true },
        });

        if (!episode) {
            return successResponse({ error: "Episode not found" }, 404);
        }

        // Process scenes to ensure they have panels
        // If a scene has no panels, generate them using AI
        const processedScenes = await Promise.all(
            (scenes as AnalyzedScene[]).map(async (scene) => {
                if (scene.panels && Array.isArray(scene.panels) && scene.panels.length > 0) {
                    return scene;
                }

                try {
                    // Generate panels for this scene
                    const panels = await import("@/lib/ai/story/panelGeneration").then(m =>
                        m.generatePanelsForScene(scene, {
                            characters: characters as AnalyzedCharacter[],
                            scriptBeats: beats,
                            storyText: storyText, // Pass storyText for beat filtering
                            // Optional: Pass target duration or style preference if available in request
                            // For now using defaults
                        })
                    );
                    return { ...scene, panels };
                } catch (error) {
                    console.error(`Failed to generate panels for scene "${scene.name}":`, error);
                    return scene; // Return original with empty panels
                }
            })
        );

        // Convert wizard data to StoryService format using utility
        const parsedData = convertWizardData(
            characters as AnalyzedCharacter[],
            processedScenes
        );

        // Build script result from beats if available
        const scriptResult = beats && Array.isArray(beats) && beats.length > 0
            ? {
                scriptText: (beats as ScriptBeat[])
                    .map((b) => b.summary || b.title)
                    .join("\n"),
                beats: beats as ScriptBeat[],
                detailLevel: "medium" as const,
            }
            : undefined;

        // Save directly using StoryService
        const result = await StoryService.saveParsedStory(
            episodeId,
            storyText,
            parsedData,
            "auto",
            scriptResult
        );

        return successResponse({
            success: true,
            story: result.story,
            sceneCount: result.sceneCount,
            panelCount: result.panelCount,
            message: `成功保存 ${result.sceneCount} 个场景，${result.panelCount} 个分镜`,
        });
    } catch (error) {
        return handleApiError(error, "generate panels");
    }
}
