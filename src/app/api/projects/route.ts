import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, successResponse } from "@/lib/apiUtils";
import { createProjectSchema, PROJECT_DEFAULTS } from "@/lib/schemas/projectSchemas";

// GET /api/projects - List all projects
export async function GET() {
    try {
        const projects = await prisma.project.findMany({
            orderBy: { updatedAt: "desc" },
            include: {
                _count: {
                    select: { panels: true, characters: true },
                },
            },
        });

        return successResponse(projects);
    } catch (error) {
        return handleApiError(error, "fetch projects");
    }
}

// POST /api/projects - Create a new project
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const data = createProjectSchema.parse(body);

        const project = await prisma.project.create({
            data: {
                name: data.name,
                description: data.description,
                representationType: data.representationType,
                stylePreset: data.stylePreset,
                styleDetail: data.styleDetail,
                ttsModel: data.ttsModel,
                imageGenModel: data.imageGenModel,
                targetDuration: data.targetDuration,
                videoModel: PROJECT_DEFAULTS.videoModel,
                videoGenerationConfig: JSON.stringify(PROJECT_DEFAULTS.videoGenerationConfig),
            } as any,
        });

        return successResponse(project, 201);
    } catch (error) {
        return handleApiError(error, "create project");
    }
}
