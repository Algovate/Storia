import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { parseStory } from "@/lib/gemini";
import { detectComicMode } from "@/lib/comicModeDetector";
import { z } from "zod";

const parseStorySchema = z.object({
    rawText: z.string().min(10, "故事内容至少需要10个字符"),
});

// POST /api/projects/[id]/story/parse - Parse story and create scenes/panels
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: projectId } = await params;
        const body = await request.json();
        const { rawText } = parseStorySchema.parse(body);

        // Check if project exists
        const project = await prisma.project.findUnique({
            where: { id: projectId },
        });

        if (!project) {
            return NextResponse.json(
                { error: "Project not found" },
                { status: 404 }
            );
        }

        // Detect comic mode based on story content
        let detectedComicMode = "normal";
        try {
            const modeDetection = await detectComicMode(rawText);
            detectedComicMode = modeDetection.mode;
            console.log(`Comic mode detected: ${detectedComicMode} (confidence: ${modeDetection.confidence}, reason: ${modeDetection.reason})`);
        } catch (detectionError) {
            console.error("Comic mode detection failed, using default:", detectionError);
            // Continue with default "normal" mode if detection fails
        }

        // Parse story with Gemini
        let parsedData;
        try {
            parsedData = await parseStory(rawText);
        } catch (parseError) {
            console.error("Story parsing failed:", parseError);
            return NextResponse.json(
                { error: "故事解析失败，请检查内容后重试" },
                { status: 422 }
            );
        }

        // Delete existing story, characters, and panels
        await prisma.story.deleteMany({ where: { projectId } });
        await prisma.character.deleteMany({ where: { projectId } });
        await prisma.panel.deleteMany({ where: { projectId } });

        // Create new story
        const story = await prisma.story.create({
            data: {
                projectId,
                rawText,
            },
        });

        // Create characters
        const characters = await Promise.all(
            parsedData.characters.map((char: any, index: number) =>
                prisma.character.create({
                    data: {
                        projectId,
                        name: char.name,
                        description: char.description,
                        appearance: char.appearance,
                        clothing: char.clothing,
                        colors: char.colors,
                        isMain: index === 0, // First character is main
                    },
                })
            )
        );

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

            // Create panels for this scene
            for (const panelData of sceneData.panels) {
                await prisma.panel.create({
                    data: {
                        projectId,
                        sceneId: scene.id,
                        order: panelOrder++,
                        action: panelData.action,
                        emotion: panelData.emotion,
                        cameraType: panelData.cameraType,
                        dialogue: panelData.dialogue,
                    },
                });
            }
        }

        // Update project status and comic mode
        await prisma.project.update({
            where: { id: projectId },
            data: { 
                status: "STORY_READY",
                comicMode: detectedComicMode,
            },
        });

        // Fetch and return complete story with relations
        const completeStory = await prisma.story.findUnique({
            where: { id: story.id },
            include: {
                scenes: {
                    orderBy: { order: "asc" },
                    include: {
                        panels: {
                            orderBy: { order: "asc" },
                        },
                    },
                },
            },
        });

        return NextResponse.json({
            story: completeStory,
            characters,
            message: `成功解析 ${parsedData.scenes.length} 个场景，${panelOrder} 个分镜`,
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { error: "验证失败", details: error.errors },
                { status: 400 }
            );
        }

        console.error("Failed to parse story:", error);
        return NextResponse.json(
            { error: "解析故事失败" },
            { status: 500 }
        );
    }
}
