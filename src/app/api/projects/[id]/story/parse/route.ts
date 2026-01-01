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
import { StoryService } from "@/lib/services/storyService";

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

        // Delegate to StoryService to handle DB operations
        const result = await StoryService.saveParsedStory(
            projectId,
            rawText,
            parsedData,
            detectedComicMode,
            narrationPreference
        );

        console.timeEnd("story-parse-total");

        return successResponse({
            story: result.story,
            characters: result.characters,
            message: `成功解析 ${result.sceneCount} 个场景，${result.panelCount} 个分镜`,
        });
    } catch (error) {
        console.timeEnd("story-parse-total");
        return handleApiError(error, "parse story");
    }
}

