import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { z } from "zod";
import { handleApiError, successResponse } from "@/lib/apiUtils";

const createProjectSchema = z.object({
    name: z.string().min(1, "项目名称不能为空").max(100),
    description: z.string().max(500).optional(),
    ttsModel: z.enum(["volcengine", "gemini"]).optional().default("volcengine"),
    imageStyle: z.string().optional(),
    targetDuration: z.number().min(30).max(600).optional().default(180), // 30s - 10min, default 3min
});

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
        const validatedData = createProjectSchema.parse(body);

        const project = await prisma.project.create({
            data: {
                name: validatedData.name,
                description: validatedData.description,
                ttsModel: validatedData.ttsModel,
                imageStyle: validatedData.imageStyle,
                targetDuration: validatedData.targetDuration,
                videoModel: "volcengine-seedance",
                videoGenerationConfig: JSON.stringify({ enableModelAudio: true }),
            },
        });

        return successResponse(project, 201);
    } catch (error) {
        return handleApiError(error, "create project");
    }
}
