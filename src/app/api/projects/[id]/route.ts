import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { z } from "zod";
import * as fs from "node:fs";
import * as path from "node:path";

const updateProjectSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional(),
    status: z.enum(["INIT", "STORY_READY", "REF_READY", "GENERATING", "VERIFYING", "DONE"]).optional(),
});

// GET /api/projects/[id] - Get project details
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        const project = await prisma.project.findUnique({
            where: { id },
            include: {
                story: {
                    include: {
                        scenes: {
                            orderBy: { order: "asc" },
                        },
                    },
                },
                characters: {
                    include: {
                        referenceImage: true,
                    },
                },
                panels: {
                    orderBy: { order: "asc" },
                    include: {
                        generations: {
                            orderBy: { attemptNumber: "desc" },
                            take: 1,
                        },
                    },
                },
            },
        });

        if (!project) {
            return NextResponse.json(
                { error: "Project not found" },
                { status: 404 }
            );
        }

        return NextResponse.json(project);
    } catch (error) {
        console.error("Failed to fetch project:", error);
        return NextResponse.json(
            { error: "Failed to fetch project" },
            { status: 500 }
        );
    }
}

// PATCH /api/projects/[id] - Update project
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await request.json();
        const validatedData = updateProjectSchema.parse(body);

        const project = await prisma.project.update({
            where: { id },
            data: validatedData,
        });

        return NextResponse.json(project);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { error: "Validation failed", details: error.errors },
                { status: 400 }
            );
        }

        console.error("Failed to update project:", error);
        return NextResponse.json(
            { error: "Failed to update project" },
            { status: 500 }
        );
    }
}

// DELETE /api/projects/[id] - Delete project
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        // Get project to check for thumbnail
        const project = await prisma.project.findUnique({
            where: { id },
            select: { thumbnailUrl: true },
        });

        // Delete thumbnail file if exists
        if (project?.thumbnailUrl) {
            try {
                if (project.thumbnailUrl.startsWith("/")) {
                    const filePath = path.join(process.cwd(), "public", project.thumbnailUrl);
                    if (fs.existsSync(filePath)) {
                        fs.unlinkSync(filePath);
                    }
                }
            } catch (fileError) {
                console.error("Failed to delete thumbnail file:", fileError);
                // Continue with project deletion even if thumbnail deletion fails
            }
        }

        await prisma.project.delete({
            where: { id },
        });

        return new NextResponse(null, { status: 204 });
    } catch (error) {
        console.error("Failed to delete project:", error);
        return NextResponse.json(
            { error: "Failed to delete project" },
            { status: 500 }
        );
    }
}
