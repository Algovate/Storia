import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { generateThumbnail } from "@/lib/gemini";
import * as fs from "node:fs";
import * as path from "node:path";

// Helper to load image as base64 from URL
async function loadImageAsBase64(imageUrl: string): Promise<string | undefined> {
    try {
        if (imageUrl.startsWith("/")) {
            const filePath = path.join(process.cwd(), "public", imageUrl);
            if (fs.existsSync(filePath)) {
                const data = fs.readFileSync(filePath);
                return data.toString("base64");
            }
        }
        return undefined;
    } catch {
        return undefined;
    }
}

// POST /api/projects/generate-thumbnails - Generate thumbnails for projects that don't have one
export async function POST(request: NextRequest) {
    try {
        // Get all projects without thumbnails
        const projectsWithoutThumbnails = await prisma.project.findMany({
            where: {
                thumbnailUrl: null,
            },
        });

        const results = [];
        let successCount = 0;
        let failCount = 0;

        for (const project of projectsWithoutThumbnails) {
            // Find the first approved panel with an image for this project
            const firstPanel = await prisma.panel.findFirst({
                where: {
                    projectId: project.id,
                    imageUrl: { not: null },
                    status: "APPROVED",
                },
                orderBy: { order: "asc" },
            });

            if (!firstPanel?.imageUrl) {
                results.push({
                    projectId: project.id,
                    projectName: project.name,
                    status: "skipped",
                    reason: "No approved panels with images",
                });
                continue;
            }

            try {
                // Load panel image as base64
                const panelImageData = await loadImageAsBase64(firstPanel.imageUrl);
                if (!panelImageData) {
                    results.push({
                        projectId: project.id,
                        projectName: project.name,
                        status: "failed",
                        reason: "Failed to load panel image",
                    });
                    failCount++;
                    continue;
                }

                // Generate thumbnail
                const thumbnailFilename = `project_${project.id}.png`;
                const thumbnailUrl = await generateThumbnail(
                    panelImageData,
                    thumbnailFilename,
                    "public/images",
                    400,
                    300
                );

                // Update project with thumbnail
                await prisma.project.update({
                    where: { id: project.id },
                    data: { thumbnailUrl },
                });

                results.push({
                    projectId: project.id,
                    projectName: project.name,
                    status: "success",
                    thumbnailUrl,
                });
                successCount++;
            } catch (error) {
                console.error(`Failed to generate thumbnail for project ${project.id}:`, error);
                results.push({
                    projectId: project.id,
                    projectName: project.name,
                    status: "failed",
                    reason: error instanceof Error ? error.message : "Unknown error",
                });
                failCount++;
            }
        }

        return NextResponse.json({
            message: `Processed ${projectsWithoutThumbnails.length} projects`,
            summary: {
                total: projectsWithoutThumbnails.length,
                success: successCount,
                failed: failCount,
                skipped: projectsWithoutThumbnails.length - successCount - failCount,
            },
            results,
        });
    } catch (error) {
        console.error("Failed to generate thumbnails:", error);
        return NextResponse.json(
            { error: "Failed to generate thumbnails", details: error instanceof Error ? error.message : "Unknown error" },
            { status: 500 }
        );
    }
}

// GET /api/projects/generate-thumbnails - Get statistics about projects without thumbnails
export async function GET() {
    try {
        const projectsWithoutThumbnails = await prisma.project.findMany({
            where: {
                thumbnailUrl: null,
            },
            include: {
                _count: {
                    select: {
                        panels: {
                            where: {
                                imageUrl: { not: null },
                                status: "APPROVED",
                            },
                        },
                    },
                },
            },
        });

        const projectsWithPanels = projectsWithoutThumbnails.filter((p: { _count: { panels: number } }) => p._count.panels > 0);

        return NextResponse.json({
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
        console.error("Failed to fetch projects without thumbnails:", error);
        return NextResponse.json(
            { error: "Failed to fetch projects" },
            { status: 500 }
        );
    }
}

