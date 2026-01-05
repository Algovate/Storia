import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import {
    getProjectId,
    handleApiError,
    successResponse,
    notFoundResponse,
    errorResponse,
} from "@/lib/apiUtils";

// Helper to parse production locks
interface ProductionLocks {
    imageGenModel?: string;
    videoModel?: string;
    imageResolution?: string;
    highFidelityMode?: boolean;
    thresholds?: {
        similarity?: number;
        color?: number;
        continuity?: number;
    };
    defaultAspectRatio?: string;
}

function parseProductionLocks(raw: string | null | undefined): ProductionLocks | null {
    if (!raw) return null;
    try {
        return JSON.parse(raw) as ProductionLocks;
    } catch {
        return null;
    }
}

// POST /api/projects/[id]/sync-series
// Purpose: sync series-level characters AND baseline settings into a project (episode) without overwriting local edits.
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const project = await prisma.project.findUnique({
            where: { id: projectId },
        });

        if (!project) {
            return notFoundResponse("Project");
        }
        if (!project.seriesId) {
            return errorResponse("Project is not linked to a series", 400);
        }

        // Fetch series and series characters
        const [series, seriesCharacters, projectCharacters] = await Promise.all([
            prisma.series.findUnique({ where: { id: project.seriesId } }),
            prisma.seriesCharacter.findMany({ where: { seriesId: project.seriesId } }),
            prisma.character.findMany({
                where: { projectId },
                include: { referenceImage: true },
            }),
        ]);

        if (!series) {
            return errorResponse("Series not found", 400);
        }

        // ===== SYNC BASELINE SETTINGS =====
        // Only fill in empty/null project fields from series (inheritance with no overwrite)
        const baselineUpdates: Record<string, unknown> = {};
        const syncedBaselines: string[] = [];

        const fillIfEmpty = (
            projectField: unknown,
            seriesField: unknown,
            fieldName: string
        ) => {
            if ((projectField === null || projectField === undefined || projectField === "") &&
                seriesField !== null && seriesField !== undefined) {
                baselineUpdates[fieldName] = seriesField;
                syncedBaselines.push(fieldName);
            }
        };

        // Visual baseline
        fillIfEmpty(project.stylePreset, series.stylePreset, "stylePreset");
        fillIfEmpty(project.styleDetail, series.styleDetail, "styleDetail");
        fillIfEmpty(project.globalNegativePrompt, series.globalNegativePrompt, "globalNegativePrompt");
        fillIfEmpty(project.consistencyProfile, series.consistencyProfile, "consistencyProfile");

        // Audio baseline
        fillIfEmpty(project.narratorVoiceConfig, series.narratorVoiceConfig, "narratorVoiceConfig");
        fillIfEmpty(project.ttsModel, series.ttsModel, "ttsModel");
        fillIfEmpty(project.bgmConfig, series.bgmConfig, "bgmConfig");

        // Production settings (respect locks - only sync if not locked or project is empty)
        const locks = parseProductionLocks(series.productionLocks);

        // For locked fields, always sync from series (even if project has value)
        // For non-locked fields, only fill if empty
        if (locks?.imageGenModel) {
            baselineUpdates.imageGenModel = series.imageGenModel;
            if (project.imageGenModel !== series.imageGenModel) {
                syncedBaselines.push("imageGenModel (locked)");
            }
        } else {
            fillIfEmpty(project.imageGenModel, series.imageGenModel, "imageGenModel");
        }

        if (locks?.videoModel) {
            baselineUpdates.videoModel = series.videoModel;
            if (project.videoModel !== series.videoModel) {
                syncedBaselines.push("videoModel (locked)");
            }
        } else {
            fillIfEmpty(project.videoModel, series.videoModel, "videoModel");
        }

        if (locks?.imageResolution) {
            baselineUpdates.imageResolution = series.imageResolution;
            if (project.imageResolution !== series.imageResolution) {
                syncedBaselines.push("imageResolution (locked)");
            }
        } else {
            fillIfEmpty(project.imageResolution, series.imageResolution, "imageResolution");
        }

        if (locks?.highFidelityMode !== undefined) {
            baselineUpdates.highFidelityMode = series.highFidelityMode;
            if (project.highFidelityMode !== series.highFidelityMode) {
                syncedBaselines.push("highFidelityMode (locked)");
            }
        } else if (!project.highFidelityMode && series.highFidelityMode) {
            baselineUpdates.highFidelityMode = series.highFidelityMode;
            syncedBaselines.push("highFidelityMode");
        }

        // Update project baseline if there are changes
        if (Object.keys(baselineUpdates).length > 0) {
            await prisma.project.update({
                where: { id: projectId },
                data: baselineUpdates,
            });
        }

        // ===== SYNC CHARACTERS =====
        const projectMap = new Map(projectCharacters.map((c) => [c.name, c]));
        const createdNames: string[] = [];
        const linkedNames: string[] = [];

        await prisma.$transaction(async (tx) => {
            for (const sc of seriesCharacters) {
                const existing = projectMap.get(sc.name);
                if (existing) {
                    if (!existing.seriesCharacterId) {
                        await tx.character.update({
                            where: { id: existing.id },
                            data: {
                                seriesCharacterId: sc.id,
                                voiceConfig: existing.voiceConfig ?? sc.voiceConfig ?? undefined,
                                background: existing.background ?? sc.background ?? undefined,
                            },
                        });
                        linkedNames.push(sc.name);
                    }
                    continue;
                }

                await tx.character.create({
                    data: {
                        projectId,
                        name: sc.name,
                        description: sc.description,
                        appearance: sc.appearance,
                        clothing: sc.clothing,
                        colors: sc.colors,
                        personality: sc.personality,
                        gender: sc.gender,
                        ageRange: sc.ageRange,
                        profession: sc.profession,
                        storyRole: sc.storyRole,
                        background: sc.background,
                        voiceConfig: sc.voiceConfig,
                        isMain: projectCharacters.length === 0 && createdNames.length === 0, // mark first as main if project is empty
                        seriesCharacterId: sc.id,
                        referenceImage: sc.imageUrl
                            ? {
                                create: {
                                    imageUrl: sc.imageUrl,
                                    thumbnailUrl: sc.thumbnailUrl || undefined,
                                    imageData: sc.imageData || undefined,
                                    isConfirmed: sc.isConfirmed,
                                },
                            }
                            : undefined,
                    },
                });
                createdNames.push(sc.name);
            }
        });

        return successResponse({
            charactersCreated: createdNames.length,
            charactersLinked: linkedNames.length,
            createdNames,
            linkedNames,
            baselinesSynced: syncedBaselines,
        });
    } catch (error) {
        return handleApiError(error, "sync series assets");
    }
}
