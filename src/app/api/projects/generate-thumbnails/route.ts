import prisma from "@/lib/db";
import { AsyncTaskType } from "@prisma/client";
import { handleApiError, successResponse } from "@/lib/apiUtils";
import { getAppConfig } from "@/lib/config/server";

// POST /api/projects/generate-thumbnails - Generate thumbnails for projects without one
export async function POST(req: Request) {
    try {
        const projectsWithoutThumbnails = await prisma.project.findMany({
            where: { thumbnailUrl: null },
        });

        const projectIds = projectsWithoutThumbnails.map((p) => p.id);
        const existingTasks = await prisma.asyncTask.findMany({
            where: {
                projectId: { in: projectIds },
                type: AsyncTaskType.THUMBNAIL_GENERATION,
                status: { in: ["PENDING", "RUNNING"] },
            },
            select: { projectId: true },
        });

        const existingProjectIds = new Set(existingTasks.map((t) => t.projectId));
        const createdTasks = [];
        const skippedProjects = [];

        for (const project of projectsWithoutThumbnails) {
            if (existingProjectIds.has(project.id)) {
                skippedProjects.push({
                    projectId: project.id,
                    projectName: project.name,
                    reason: "Task already pending",
                });
                continue;
            }

            const task = await prisma.asyncTask.create({
                data: {
                    projectId: project.id,
                    type: AsyncTaskType.THUMBNAIL_GENERATION,
                    status: "PENDING",
                    metadata: JSON.stringify({ source: "batch" }),
                },
            });

            createdTasks.push({
                projectId: project.id,
                projectName: project.name,
                taskId: task.id,
            });
        }

        const protocol = req.headers.get("x-forwarded-proto") || "http";
        const host = req.headers.get("host") || (() => {
            const appConfig = getAppConfig();
            if (!appConfig?.server?.hostname) return null;
            return `${appConfig.server.hostname}:${appConfig.server.port}`;
        })();

        if (host) {
            for (const task of createdTasks) {
                const url = `${protocol}://${host}/api/projects/${task.projectId}/tasks`;
                fetch(url, { method: "POST" }).catch((error) => {
                    console.error(`[Thumbnail Task] Failed to trigger worker for project ${task.projectId}:`, error);
                });
            }
        } else {
            console.warn("[Thumbnail Task] Missing host header and no config fallback; tasks remain queued without trigger");
        }

        return successResponse({
            message: `Queued ${createdTasks.length} thumbnail tasks`,
            totalProjects: projectsWithoutThumbnails.length,
            queued: createdTasks.length,
            skipped: skippedProjects.length,
            tasks: createdTasks,
            skippedProjects,
            triggerHost: host || null,
        }, 202);
    } catch (error) {
        return handleApiError(error, "generate thumbnails");
    }
}

// GET /api/projects/generate-thumbnails - Get statistics about projects without thumbnails
export async function GET() {
    try {
        const projectsWithoutThumbnails = await prisma.project.findMany({
            where: { thumbnailUrl: null },
            include: {
                _count: {
                    select: {
                        panels: { where: { imageUrl: { not: null }, status: "APPROVED" } },
                    },
                },
            },
        });

        const projectsWithPanels = projectsWithoutThumbnails.filter((p: { _count: { panels: number } }) => p._count.panels > 0);

        return successResponse({
            totalProjectsWithoutThumbnails: projectsWithoutThumbnails.length,
            projectsWithApprovedPanels: projectsWithPanels.length,
            projectsWithoutPanels: projectsWithoutThumbnails.length - projectsWithPanels.length,
            projects: projectsWithoutThumbnails.map((p: { id: string; name: string; _count: { panels: number } }) => ({
                id: p.id,
                name: p.name,
                hasApprovedPanels: p._count.panels > 0,
                approvedPanelsCount: p._count.panels,
            })),
        });
    } catch (error) {
        return handleApiError(error, "fetch projects without thumbnails");
    }
}
