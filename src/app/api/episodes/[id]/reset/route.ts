import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";

export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    try {
        await prisma.$transaction(async (tx) => {
            // Verify episode exists
            const episode = await tx.episode.findUnique({ where: { id } });
            if (!episode) {
                throw new Error("Episode not found");
            }

            // 1. Delete all Panels (Cascades to Panel GenerationHistory, and AsyncTasks linked to Panel)
            await tx.panel.deleteMany({
                where: { episodeId: id }
            });

            // 2. Delete all Scenes (Cascades to SceneReferenceImage)
            // We need to find the story first
            const story = await tx.story.findUnique({
                where: { episodeId: id },
                select: { id: true }
            });

            if (story) {
                await tx.scene.deleteMany({
                    where: { storyId: story.id }
                });
            }

            // 3. Delete all Characters (Cascades to ReferenceImage)
            await tx.character.deleteMany({
                where: { episodeId: id }
            });

            // 4. Delete remaining AsyncTasks (Episode-level tasks not linked to panels)
            await tx.asyncTask.deleteMany({
                where: { episodeId: id }
            });

            // 5. Reset Episode status and clear generated fields
            // We keep user inputs like name, description, representationType/stylePreset/styleDetail, globalNegativePrompt, aspectRatios
            await tx.episode.update({
                where: { id },
                data: {
                    status: "INIT",
                    thumbnailUrl: null,
                    thumbnailData: null,
                    fullMovieUrl: null,
                    bgmConfig: null,           // Reset generated BGM config
                    videoGenerationConfig: null, // Reset generated video config (keep default model settings? No, Prisma schema has defaults on model strings, this JSON is usually for specific generated overrides)
                    narratorVoiceConfig: null,   // Reset generated/selected voice config
                    consistencyProfile: null,    // Reset internal consistency data
                }
            });
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Failed to reset episode:", error);
        return NextResponse.json(
            { error: "Failed to reset episode data" },
            { status: 500 }
        );
    }
}
