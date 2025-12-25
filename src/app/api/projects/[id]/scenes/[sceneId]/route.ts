import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { z } from "zod";

const updateSceneSchema = z.object({
    description: z.string().min(1, "场景描述不能为空").optional(),
    mood: z.string().nullable().optional(),
    setting: z.string().nullable().optional(),
});

// GET /api/projects/[id]/scenes/[sceneId] - Get scene details
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
    try {
        const { id: projectId, sceneId } = await params;

        // Verify scene belongs to project
        const scene = await prisma.scene.findFirst({
            where: {
                id: sceneId,
                story: {
                    projectId,
                },
            },
            include: {
                panels: {
                    orderBy: { order: "asc" },
                },
            },
        });

        if (!scene) {
            return NextResponse.json(
                { error: "Scene not found" },
                { status: 404 }
            );
        }

        return NextResponse.json({ scene });
    } catch (error) {
        console.error("Failed to fetch scene:", error);
        return NextResponse.json(
            { error: "Failed to fetch scene" },
            { status: 500 }
        );
    }
}

// PATCH /api/projects/[id]/scenes/[sceneId] - Update scene
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
    try {
        const { id: projectId, sceneId } = await params;
        const body = await request.json();
        const updateData = updateSceneSchema.parse(body);

        // Verify scene belongs to project
        const existingScene = await prisma.scene.findFirst({
            where: {
                id: sceneId,
                story: {
                    projectId,
                },
            },
        });

        if (!existingScene) {
            return NextResponse.json(
                { error: "Scene not found" },
                { status: 404 }
            );
        }

        // Update scene
        const scene = await prisma.scene.update({
            where: { id: sceneId },
            data: updateData,
            include: {
                panels: {
                    orderBy: { order: "asc" },
                },
            },
        });

        return NextResponse.json({
            scene,
            message: "场景已更新",
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { error: "Validation failed", details: error.errors },
                { status: 400 }
            );
        }

        console.error("Failed to update scene:", error);
        return NextResponse.json(
            { error: "Failed to update scene" },
            { status: 500 }
        );
    }
}

