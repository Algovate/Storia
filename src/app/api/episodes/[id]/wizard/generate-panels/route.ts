import { NextRequest, NextResponse } from "next/server";
import { getEpisodeId, handleApiError, successResponse } from "@/lib/api/utils";
import prisma from "@/lib/infra/db";
import { StoryService } from "@/lib/episode/services/storyService";
import { convertWizardData } from "@/lib/wizard/typeConversion";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import type { AnalyzedCharacter, AnalyzedItem, AnalyzedScene } from "@/lib/ai/story/types";

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const { storyText, storySummary, characters, items, scenes, selectedIndices } = await request.json();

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
        // If a scene has no panels AND is selected, generate them using AI
        const processedScenes = await Promise.all(
            (scenes as AnalyzedScene[]).map(async (scene, idx) => {
                // Skip if scene already has panels
                if (scene.panels && Array.isArray(scene.panels) && scene.panels.length > 0) {
                    return scene;
                }

                // Skip if not in selectedIndices (if provided)
                if (selectedIndices && !selectedIndices.includes(idx)) {
                    return scene;
                }

                try {
                    // Generate panels for this scene
                    const panels = await import("@/lib/ai/story/panelGeneration").then(m =>
                        m.generatePanelsForScene(scene, {
                            characters: characters as AnalyzedCharacter[],
                            items: items as AnalyzedItem[] | undefined,
                            storyText: storyText,
                            storySummary: storySummary, // Use generated storySummary if available
                            sceneIndex: idx,
                            totalScenes: scenes.length,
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

        // Build script result - use generated storySummary if available, otherwise fallback to storyText
        const scriptResult = {
            storySummary: storySummary || storyText, // Use generated storySummary if available
            detailLevel: "medium" as const,
        };

        // Save directly using StoryService
        const result = await StoryService.saveParsedStory(
            episodeId,
            storyText,
            parsedData,
            "auto",
            scriptResult
        );

        if (!result) {
            return successResponse({ error: "保存故事失败" }, 500);
        }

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
