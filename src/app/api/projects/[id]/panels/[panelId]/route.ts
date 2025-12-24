import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/constants";
import { z } from "zod";

const cameraTypeValues = CAMERA_TYPES.map((type) => type.value);
const emotionValues = EMOTIONS.map((emotion) => emotion.value);

const updatePanelSchema = z.object({
    action: z.string().optional(),
    emotion: z.enum(emotionValues as [string, ...string[]]).optional(),
    cameraType: z.enum(cameraTypeValues as [string, ...string[]]).optional(),
    dialogue: z.string().optional(),
    order: z.number().optional(),
});

// GET /api/projects/[id]/panels/[panelId] - Get panel details
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: projectId, panelId } = await params;

        const panel = await prisma.panel.findFirst({
            where: { id: panelId, projectId },
            include: {
                scene: true,
                generations: {
                    orderBy: { attemptNumber: "desc" },
                },
            },
        });

        if (!panel) {
            return NextResponse.json({ error: "Panel not found" }, { status: 404 });
        }

        return NextResponse.json(panel);
    } catch (error) {
        console.error("Failed to fetch panel:", error);
        return NextResponse.json(
            { error: "Failed to fetch panel" },
            { status: 500 }
        );
    }
}

// PATCH /api/projects/[id]/panels/[panelId] - Update panel
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: projectId, panelId } = await params;
        const body = await request.json();
        const validatedData = updatePanelSchema.parse(body);

        const panel = await prisma.panel.updateMany({
            where: { id: panelId, projectId },
            data: validatedData,
        });

        if (panel.count === 0) {
            return NextResponse.json({ error: "Panel not found" }, { status: 404 });
        }

        const updatedPanel = await prisma.panel.findUnique({
            where: { id: panelId },
        });

        return NextResponse.json(updatedPanel);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { error: "Validation failed", details: error.errors },
                { status: 400 }
            );
        }

        console.error("Failed to update panel:", error);
        return NextResponse.json(
            { error: "Failed to update panel" },
            { status: 500 }
        );
    }
}

// DELETE /api/projects/[id]/panels/[panelId] - Delete panel
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: projectId, panelId } = await params;

        await prisma.panel.deleteMany({
            where: { id: panelId, projectId },
        });

        return new NextResponse(null, { status: 204 });
    } catch (error) {
        console.error("Failed to delete panel:", error);
        return NextResponse.json(
            { error: "Failed to delete panel" },
            { status: 500 }
        );
    }
}
