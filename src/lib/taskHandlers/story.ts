import prisma from "@/lib/db";
import { AsyncTask } from "@prisma/client";
import { generateStory, improveStory, parseStory } from "@/lib/gemini";
import { StoryService } from "@/lib/services/storyService";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/socket";
import { claimAsyncTask } from "@/lib/taskHandlers/taskClaim";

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
    result?: {
        story: unknown;
        characters: unknown[];
        sceneCount: number;
        panelCount: number;
        message: string;
    };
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
            projectId: task.projectId,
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
            projectId: task.projectId,
            status: "SUCCEEDED",
            progress: 100,
            metadata: completionMetadata
        });

        return { taskId: task.id, status: "SUCCEEDED", updated: true };

    } catch (error) {
        console.error(`[StoryTask] Generation failed for task ${task.id}:`, error);
        const errorMessage = error instanceof Error ? error.message : "Story generation failed";

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "FAILED",
                error: errorMessage,
            }
        });

        emitTaskComplete({
            taskId: task.id,
            projectId: task.projectId,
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
            projectId: task.projectId,
            status: "RUNNING",
            progress: 10
        });

        const metadata = JSON.parse(task.metadata || "{}") as StoryParsingMetadata;
        const { rawText, narrationPreference, targetDuration } = metadata;

        const project = await prisma.project.findUnique({
            where: { id: task.projectId },
        });

        if (!project) {
            throw new Error("Project not found");
        }

        // Query series context if project belongs to a series
        let seriesContext = undefined;
        if (project.seriesId) {
            const [seriesCharacters, seriesLocations] = await Promise.all([
                prisma.seriesCharacter.findMany({
                    where: { seriesId: project.seriesId },
                    select: { name: true, description: true, appearance: true }
                }),
                prisma.seriesLocation.findMany({
                    where: { seriesId: project.seriesId },
                    select: { name: true, description: true, setting: true }
                }),
            ]);
            if (seriesCharacters.length > 0 || seriesLocations.length > 0) {
                seriesContext = {
                    characters: seriesCharacters,
                    locations: seriesLocations,
                };
                console.log(`[StoryTask] Injecting series context: ${seriesCharacters.length} characters, ${seriesLocations.length} locations`);
            }
        }

        // Parse Story with series context
        const parseStoryPromise = parseStory(rawText, {
            narrationPreference,
            targetDuration,
            representationType: (project as any).representationType,
            seriesContext,
        });

        const [parsedData] = await Promise.all([parseStoryPromise]);

        if (!parsedData) {
            throw new Error("Failed to parse story data");
        }

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { progress: 50, status: "RUNNING" }
        });

        emitTaskUpdate({
            taskId: task.id,
            projectId: task.projectId,
            status: "RUNNING",
            progress: 50
        });

        // Save to DB
        const result = await StoryService.saveParsedStory(
            task.projectId,
            rawText,
            parsedData,
            narrationPreference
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
            projectId: task.projectId,
            status: "SUCCEEDED",
            progress: 100,
            metadata: completionResult // Send result directly in metadata or as result? metadata field in payload.
        });

        return { taskId: task.id, status: "SUCCEEDED", updated: true };

    } catch (error) {
        console.error(`[StoryTask] Parsing failed for task ${task.id}:`, error);
        const errorMessage = error instanceof Error ? error.message : "Story parsing failed";

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "FAILED",
                error: errorMessage,
            }
        });

        emitTaskComplete({
            taskId: task.id,
            projectId: task.projectId,
            status: "FAILED",
            error: errorMessage
        });

        return { taskId: task.id, status: "FAILED", updated: true, error: errorMessage };
    }
}
