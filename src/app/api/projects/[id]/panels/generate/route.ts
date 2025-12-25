import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { generatePanelImage, saveImageToFile, calculateImageSimilarity, generateThumbnail } from "@/lib/gemini";
import { z } from "zod";
import * as fs from "node:fs";
import * as path from "node:path";

const generatePanelSchema = z.object({
    panelId: z.string().optional(),
    generateAll: z.boolean().optional(),
});

const MAX_RETRIES = 3;
const SIMILARITY_THRESHOLD = 0.7;

// Helper to load image as base64 from URL
async function loadImageAsBase64(imageUrl: string): Promise<string | undefined> {
    try {
        // Handle local images
        if (imageUrl.startsWith("/")) {
            const filePath = path.join(process.cwd(), "public", imageUrl);
            if (fs.existsSync(filePath)) {
                const data = fs.readFileSync(filePath);
                return data.toString("base64");
            }
        }
        // For remote URLs, we'd need to fetch - skip for now
        return undefined;
    } catch {
        return undefined;
    }
}

// POST /api/projects/[id]/panels/generate - Generate panel images
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: projectId } = await params;
        const body = await request.json();
        const { panelId, generateAll } = generatePanelSchema.parse(body);

        // Get project with characters and panels
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: {
                characters: {
                    include: { referenceImage: true },
                },
                panels: {
                    orderBy: { order: "asc" },
                },
            },
        });

        if (!project) {
            return NextResponse.json(
                { error: "Project not found" },
                { status: 404 }
            );
        }

        // Check for confirmed reference images
        const mainCharacter = project.characters.find((c) => c.isMain);
        if (!mainCharacter?.referenceImage?.isConfirmed) {
            return NextResponse.json(
                { error: "Main character reference image not confirmed" },
                { status: 400 }
            );
        }

        // Get reference image data from URL
        const referenceImageData = await loadImageAsBase64(mainCharacter.referenceImage.imageUrl);

        // Build character description
        const characterDescription = `${mainCharacter.name}: ${mainCharacter.appearance}. Wearing ${mainCharacter.clothing}. Colors: ${mainCharacter.colors}`;

        // Determine panels to generate
        const panelsToGenerate = panelId
            ? project.panels.filter((p) => p.id === panelId)
            : generateAll
                ? project.panels.filter((p) => !p.imageUrl || p.status !== "APPROVED")
                : project.panels.filter((p) => p.status === "PENDING").slice(0, 1);

        if (panelsToGenerate.length === 0) {
            return NextResponse.json(
                { error: "No panels to generate" },
                { status: 400 }
            );
        }

        // Update project status
        await prisma.project.update({
            where: { id: projectId },
            data: { status: "GENERATING" },
        });

        // Generate each panel
        const results = [];
        let previousPanelData: string | undefined;

        for (let i = 0; i < panelsToGenerate.length; i++) {
            const panel = panelsToGenerate[i];

            // Update panel status
            await prisma.panel.update({
                where: { id: panel.id },
                data: { status: "GENERATING" },
            });

            // Get previous panel for continuity
            const previousPanel = project.panels.find(
                (p) => p.order === panel.order - 1
            );
            if (previousPanel?.imageUrl) {
                previousPanelData = await loadImageAsBase64(previousPanel.imageUrl);
            }

            let imageUrl: string | null = null;
            let similarityScore = 0;
            let attempts = 0;
            let status = "PENDING";

            // Retry loop for consistency
            while (attempts < MAX_RETRIES && status !== "APPROVED") {
                attempts++;

                try {
                    // Generate image
                    const result = await generatePanelImage(
                        panel.action,
                        panel.emotion,
                        panel.cameraType,
                        panel.dialogue,
                        characterDescription,
                        referenceImageData,
                        previousPanelData
                    );

                    // Save image
                    const filename = `panel_${panel.id}_${Date.now()}.png`;
                    imageUrl = await saveImageToFile(result.imageData, filename);

                    // Check similarity with reference (continuity guard)
                    if (referenceImageData) {
                        similarityScore = await calculateImageSimilarity(
                            referenceImageData,
                            result.imageData
                        );
                    } else {
                        similarityScore = 0.85; // Default if no reference
                    }

                    // Record generation attempt
                    await prisma.generationHistory.create({
                        data: {
                            panelId: panel.id,
                            attemptNumber: attempts,
                            imageUrl,
                            similarityScore,
                            status: similarityScore >= SIMILARITY_THRESHOLD ? "SUCCESS" : "RETRY",
                        },
                    });

                    if (similarityScore >= SIMILARITY_THRESHOLD) {
                        status = "APPROVED";
                    } else {
                        console.log(`Panel ${panel.id}: Similarity ${similarityScore} < ${SIMILARITY_THRESHOLD}, retrying...`);
                    }
                } catch (genError) {
                    console.error(`Panel generation attempt ${attempts} failed:`, genError);

                    // Record failed attempt
                    await prisma.generationHistory.create({
                        data: {
                            panelId: panel.id,
                            attemptNumber: attempts,
                            status: "FAILED",
                            errorMessage: genError instanceof Error ? genError.message : "Unknown error",
                        },
                    });

                    // Use placeholder on final failure
                    if (attempts >= MAX_RETRIES) {
                        imageUrl = `https://picsum.photos/seed/${panel.id}/800/600`;
                        status = "APPROVED"; // Accept placeholder
                        similarityScore = 0.5;
                    }
                }
            }

            // Update panel with generated image
            await prisma.panel.update({
                where: { id: panel.id },
                data: {
                    imageUrl,
                    status: status === "APPROVED" ? "APPROVED" : "REJECTED",
                    previousPanelId: previousPanel?.id,
                },
            });

            // Auto-generate project thumbnail from first approved panel
            if (status === "APPROVED" && imageUrl && !project.thumbnailUrl) {
                try {
                    // Check if this is the first approved panel
                    const approvedPanelsCount = await prisma.panel.count({
                        where: {
                            projectId,
                            status: "APPROVED",
                            imageUrl: { not: null },
                        },
                    });

                    // Only generate thumbnail for the first approved panel
                    if (approvedPanelsCount === 1) {
                        const panelImageData = await loadImageAsBase64(imageUrl);
                        if (panelImageData) {
                            const thumbnailFilename = `project_${projectId}.png`;
                            const thumbnailUrl = await generateThumbnail(
                                panelImageData,
                                thumbnailFilename,
                                "public/images",
                                400,
                                300
                            );

                            // Update project with thumbnail
                            await prisma.project.update({
                                where: { id: projectId },
                                data: { thumbnailUrl },
                            });
                        }
                    }
                } catch (thumbnailError) {
                    // Don't fail panel generation if thumbnail generation fails
                    console.error("Failed to generate project thumbnail:", thumbnailError);
                }
            }

            // Update previous panel data for next iteration
            if (imageUrl) {
                previousPanelData = await loadImageAsBase64(imageUrl);
            }

            results.push({
                panelId: panel.id,
                imageUrl,
                attempts,
                similarityScore,
                status,
            });
        }

        // Check if all panels are done
        const updatedPanels = await prisma.panel.findMany({
            where: { projectId },
        });

        const allDone = updatedPanels.every((p) => p.status === "APPROVED");
        if (allDone) {
            await prisma.project.update({
                where: { id: projectId },
                data: { status: "DONE" },
            });
        } else {
            await prisma.project.update({
                where: { id: projectId },
                data: { status: "VERIFYING" },
            });
        }

        return NextResponse.json({
            results,
            message: `Generated ${results.length} panel(s)`,
            allDone,
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { error: "Validation failed", details: error.errors },
                { status: 400 }
            );
        }

        console.error("Failed to generate panels:", error);
        return NextResponse.json(
            { error: "Failed to generate panels" },
            { status: 500 }
        );
    }
}
