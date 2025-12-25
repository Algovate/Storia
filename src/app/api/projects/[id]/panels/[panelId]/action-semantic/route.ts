import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { analyzeActionSemantic } from "@/lib/actionPlanner";
import { z } from "zod";

const updateActionSemanticSchema = z.object({
    action: z.string().optional(),
});

// GET /api/projects/[id]/panels/[panelId]/action-semantic - Get action semantic for a panel
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: projectId, panelId } = await params;

        // Get panel
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                project: true,
            },
        });

        if (!panel || panel.projectId !== projectId) {
            return NextResponse.json(
                { error: "Panel not found" },
                { status: 404 }
            );
        }

        // Return existing action semantic if available
        if (panel.actionSemantic) {
            return NextResponse.json({
                actionSemantic: JSON.parse(panel.actionSemantic),
            });
        }

        return NextResponse.json({
            actionSemantic: null,
        });
    } catch (error) {
        console.error("Failed to get action semantic:", error);
        return NextResponse.json(
            { error: "Failed to get action semantic" },
            { status: 500 }
        );
    }
}

// POST /api/projects/[id]/panels/[panelId]/action-semantic - Analyze and save action semantic
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: projectId, panelId } = await params;
        const body = await request.json();
        const { action } = updateActionSemanticSchema.parse(body);

        // Get panel and project
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                project: true,
            },
        });

        if (!panel || panel.projectId !== projectId) {
            return NextResponse.json(
                { error: "Panel not found" },
                { status: 404 }
            );
        }

        const comicMode = (panel.project.comicMode as string) || "normal";

        if (comicMode !== "action") {
            return NextResponse.json(
                { error: "Action semantic is only available for Action Comic Mode projects" },
                { status: 400 }
            );
        }

        // Analyze action semantic
        const actionText = action || panel.action;
        const actionSemantic = await analyzeActionSemantic(actionText, comicMode);

        if (!actionSemantic) {
            return NextResponse.json(
                { error: "Failed to analyze action semantic" },
                { status: 500 }
            );
        }

        // Save to panel
        await prisma.panel.update({
            where: { id: panelId },
            data: {
                actionSemantic: JSON.stringify(actionSemantic),
            },
        });

        return NextResponse.json({
            actionSemantic,
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { error: "Validation failed", details: error.errors },
                { status: 400 }
            );
        }

        console.error("Failed to analyze action semantic:", error);
        return NextResponse.json(
            { error: "Failed to analyze action semantic" },
            { status: 500 }
        );
    }
}

