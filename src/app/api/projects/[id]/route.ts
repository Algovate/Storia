import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { z } from "zod";
import * as fs from "node:fs";
import * as path from "node:path";
import {
    getProjectId,
    handleApiError,
    successResponse,
    notFoundResponse,
    noContentResponse,
} from "@/lib/apiUtils";
import { transformCharacters } from "@/lib/characterUtils";

const updateProjectSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional(),
    status: z.enum(["INIT", "STORY_READY", "REF_READY", "GENERATING", "VERIFYING", "DONE"]).optional(),
    aspectRatio: z.string().optional(), // Aspect ratio for all panels (e.g., "16:9", "1:1", "9:16")
    videoModel: z.string().optional(), // Video generation model (e.g., "local-ffmpeg", "volcengine-v2")
    imageStyle: z.string().optional(), // Custom style prompt
    globalNegativePrompt: z.string().optional(), // Negative prompt
});

// GET /api/projects/[id] - Get project details
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getProjectId(params);

        const project = await prisma.project.findUnique({
            where: { id },
            include: {
                story: {
                    include: {
                        scenes: {
                            orderBy: { order: "asc" },
                            include: {
                                referenceImage: true,
                                panels: {
                                    select: { id: true, imageUrl: true },
                                    orderBy: { order: "asc" },
                                },
                            },
                        },
                    },
                },
                characters: {
                    include: { referenceImage: true },
                },
                panels: {
                    orderBy: { order: "asc" },
                    include: {
                        generations: {
                            orderBy: { attemptNumber: "desc" },
                        },
                    },
                },
            },
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        // Transform characters to parse voiceConfig
        const transformedProject = {
            ...project,
            characters: transformCharacters(project.characters),
        };

        return successResponse(transformedProject);
    } catch (error) {
        return handleApiError(error, "fetch project");
    }
}

// PATCH /api/projects/[id] - Update project
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getProjectId(params);
        const body = await request.json();
        const validatedData = updateProjectSchema.parse(body);

        const project = await prisma.project.update({
            where: { id },
            data: validatedData,
        });

        return successResponse(project);
    } catch (error) {
        return handleApiError(error, "update project");
    }
}

// DELETE /api/projects/[id] - Delete project
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getProjectId(params);

        // Get project to check for thumbnail
        const project = await prisma.project.findUnique({
            where: { id },
            select: { thumbnailUrl: true },
        });

        // Delete thumbnail file if exists
        if (project?.thumbnailUrl?.startsWith("/")) {
            try {
                const filePath = path.join(process.cwd(), "public", project.thumbnailUrl);
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            } catch (fileError) {
                console.error("Failed to delete thumbnail file:", fileError);
            }
        }

        await prisma.project.delete({ where: { id } });

        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete project");
    }
}
