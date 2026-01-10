import prisma from "@/lib/db";
import { AsyncTask } from "@prisma/client";
import { generateStory, improveStory, parseStory } from "@/lib/ai/storyEngine";
import { generateScript } from "@/lib/ai/scriptGenerator";
import { StoryService } from "@/lib/services/storyService";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/socket";
import { claimAsyncTask } from "@/lib/taskHandlers/taskClaim";
import type { ScriptDetailLevel, ScriptResult } from "@/types/script";

interface StoryGenerationMetadata {
    type: "create" | "improve";
    prompt: string;
    currentText?: string;
    genre?: string;
    length?: string;
    representationType?: string;
    result?: string;
}

interface StoryParsingMetadata {
    rawText: string;
    narrationPreference?: "auto" | "low" | "none";
    targetDuration?: number;
    panelCountRange?: { min: number; max: number };
    detailLevel?: ScriptDetailLevel;
    result?: {
        story: unknown;
        characters: unknown[];
        sceneCount: number;
        panelCount: number;
        message: string;
    };
}

/**
 * Convert technical API errors to user-friendly Chinese messages
 */
function getUserFriendlyError(error: unknown): string {
    const errorMessage = error instanceof Error ? error.message : String(error);

    // Gemini API specific errors
    if (errorMessage.includes("location is not supported") || errorMessage.includes("FAILED_PRECONDITION")) {
        return "Gemini API 在当前地区不可用，请检查网络代理设置或联系管理员";
    }
    if (errorMessage.includes("RESOURCE_EXHAUSTED") || errorMessage.includes("quota")) {
        return "API 配额已用尽，请稍后重试或联系管理员";
    }
    if (errorMessage.includes("RATE_LIMIT") || errorMessage.includes("rate limit")) {
        return "请求过于频繁，请稍后重试";
    }
    if (errorMessage.includes("INVALID_API_KEY") || errorMessage.includes("API key")) {
        return "API 密钥无效，请检查配置";
    }
    if (errorMessage.includes("PERMISSION_DENIED")) {
        return "API 权限不足，请检查账户设置";
    }
    if (errorMessage.includes("UNAVAILABLE") || errorMessage.includes("503")) {
        return "AI 服务暂时不可用，请稍后重试";
    }
    if (errorMessage.includes("timeout") || errorMessage.includes("DEADLINE_EXCEEDED")) {
        return "请求超时，请稍后重试";
    }
    if (errorMessage.includes("network") || errorMessage.includes("Failed to fetch")) {
        return "网络连接失败，请检查网络设置";
    }

    // Return original if no match, but clean up common prefixes
    return errorMessage.replace(/^Error:\s*/i, "").slice(0, 200);
}


/**
 * Handle Story Generation Task
 */
export async function handleStoryGenerationTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    try {
        // 1. Mark Running
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "RUNNING", progress: 10 }
        });

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "RUNNING",
            progress: 10
        });

        const metadata = JSON.parse(task.metadata || "{}") as StoryGenerationMetadata;
        const { type, prompt, currentText, genre, length, representationType } = metadata;

        let result = "";

        if (type === "create") {
            result = await generateStory(prompt, { genre, length, representationType });
        } else if (type === "improve") {
            if (!currentText) throw new Error("Current text is required for improvement");
            result = await improveStory(currentText, prompt);
        } else {
            throw new Error("Invalid generation type");
        }

        const completionMetadata = { ...metadata, result };

        // Save result to Story if successful
        if (result) {
            try {
                // Find story associated with episode
                const story = await prisma.story.findFirst({
                    where: { episodeId: task.episodeId }
                });

                if (story) {
                    await prisma.story.update({
                        where: { id: story.id },
                        data: { rawText: result }
                    });
                } else {
                    // Create story if not exists
                    await prisma.story.create({
                        data: {
                            episodeId: task.episodeId,
                            rawText: result
                        }
                    });
                }
            } catch (dbError) {
                console.error("[StoryTask] Failed to save result to DB:", dbError);
                // Don't fail the task if save fails, user still gets result in metadata
            }
        }

        // 2. Mark Succeeded
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "SUCCEEDED",
                progress: 100,
                metadata: JSON.stringify(completionMetadata),
            }
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "SUCCEEDED",
            progress: 100,
            metadata: completionMetadata
        });

        return { taskId: task.id, status: "SUCCEEDED", updated: true };

    } catch (error) {
        console.error(`[StoryTask] Generation failed for task ${task.id}:`, error);
        const errorMessage = getUserFriendlyError(error);

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "FAILED",
                error: errorMessage,
            }
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "FAILED",
            error: errorMessage
        });

        return { taskId: task.id, status: "FAILED", updated: true, error: errorMessage };
    }
}

/**
 * Handle Story Parsing Task
 */
export async function handleStoryParsingTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    try {
        // 1. Mark Running
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "RUNNING", progress: 10 }
        });

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "RUNNING",
            progress: 10
        });

        const metadata = JSON.parse(task.metadata || "{}") as StoryParsingMetadata;
        const { rawText, narrationPreference, targetDuration, panelCountRange } = metadata;

        const episode = await prisma.episode.findUnique({
            where: { id: task.episodeId },
        });

        if (!episode) {
            throw new Error("Episode not found");
        }

        // Query series context if episode belongs to a series
        let seriesContext = undefined;
        if (episode.seriesId) {
            const [seriesCharacters, seriesLocations] = await Promise.all([
                prisma.seriesCharacter.findMany({
                    where: { seriesId: episode.seriesId },
                    select: { name: true, description: true, appearance: true }
                }),
                prisma.seriesLocation.findMany({
                    where: { seriesId: episode.seriesId },
                    select: { name: true, description: true, setting: true }
                }),
            ]);

            if (seriesCharacters.length > 0 || seriesLocations.length > 0) {
                seriesContext = {
                    characters: seriesCharacters,
                    locations: seriesLocations,
                };
            }
        }

        // Generate script representation before parsing (optional)
        const requestedDetailLevel = metadata.detailLevel || "medium";
        let scriptResult: ScriptResult | null = null;
        try {
            scriptResult = await generateScript(rawText, {
                detailLevel: requestedDetailLevel,
                representationType: episode.representationType,
                enhanced: true, // Request enhanced beats with quality scores
            });
        } catch (error) {
            console.warn(`[StoryTask] Script generation failed, falling back to raw story:`, error);
        }

        // Parse Story with series context
        const parseStoryPromise = parseStory(rawText, {
            narrationPreference,
            targetDuration,
            panelCountRange,
            representationType: episode.representationType,
            seriesContext,
            scriptText: scriptResult?.scriptText,
            scriptBeats: scriptResult?.beats,
            scriptDetailLevel: scriptResult?.detailLevel || requestedDetailLevel,
        });

        const [parsedData] = await Promise.all([parseStoryPromise]);

        // Validate parsed data has required structure
        const typedParsedData = parsedData as { characters?: unknown[]; scenes?: unknown[] } | null | undefined;
        if (!typedParsedData || !Array.isArray(typedParsedData.characters) || !Array.isArray(typedParsedData.scenes)) {
            throw new Error("Failed to parse story data: invalid or incomplete response");
        }

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { progress: 50, status: "RUNNING" }
        });

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "RUNNING",
            progress: 50
        });

        // Save to DB
        const result = await StoryService.saveParsedStory(
            task.episodeId,
            rawText,
            parsedData as import("@/lib/types/story").ParsedStoryData,
            narrationPreference,
            scriptResult || undefined
        );

        const completionResult = {
            story: result.story,
            // ParsedStoryData vs Transformed characters... StoryService returns what UI needs usually.
            // But we need to be careful about JSON size constraints if we send huge payload via socket.
            // Socket.io standard limit is 1MB. Story data should be small enough.
            characters: result.characters,
            sceneCount: result.sceneCount,
            panelCount: result.panelCount,
            message: `成功解析 ${result.sceneCount} 个场景，${result.panelCount} 个分镜`,
            // New assets that can be promoted to series
            newCharacters: result.newCharacters,
            newScenes: result.newScenes,
            script: scriptResult
                ? {
                    scriptText: scriptResult.scriptText,
                    beats: scriptResult.beats,
                    detailLevel: scriptResult.detailLevel,
                }
                : undefined,
        };

        const completionMetadata = { ...metadata, result: completionResult };

        // 2. Mark Succeeded
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "SUCCEEDED",
                progress: 100,
                metadata: JSON.stringify(completionMetadata),
            }
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "SUCCEEDED",
            progress: 100,
            metadata: completionResult // Send result directly in metadata or as result? metadata field in payload.
        });

        return { taskId: task.id, status: "SUCCEEDED", updated: true };

    } catch (error) {
        console.error(`[StoryTask] Parsing failed for task ${task.id}:`, error);
        const errorMessage = getUserFriendlyError(error);

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "FAILED",
                error: errorMessage,
            }
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "FAILED",
            error: errorMessage
        });

        return { taskId: task.id, status: "FAILED", updated: true, error: errorMessage };
    }
}
