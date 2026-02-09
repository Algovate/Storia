import type { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    noContentResponse,
} from "@/lib/api/utils";
import { resequencePanelOrders } from "@/lib/panels/serverUtils";
import { panelQuery } from "@/lib/infra/queryBuilders";
import { requireEpisodeOwnership } from "@/lib/auth/utils";



const updatePanelSchema = z.object({
    action: z.string().optional(),
    evidenceRefs: z.string().optional().nullable(),
    evidenceNote: z.string().optional().nullable(),
    shotReason: z.string().optional().nullable(),
    charactersOnScreen: z.string().optional().nullable(),
    characterConstraints: z.string().optional().nullable(),
    promptConstraints: z.string().optional().nullable(),
    fxConfig: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    emotion: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    cameraType: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    cameraAngle: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    rhythmTag: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    dialogue: z.string().optional().nullable(),
    order: z.number().optional(),
    imageUrl: z.string().optional().nullable(),
    // Video config fields
    videoDuration: z.number().optional().nullable(),
    targetVideoDuration: z.number().optional().nullable(),
    durationLocked: z.boolean().optional(),
    cameraMotion: z.string().optional().nullable(),
    transitionType: z.string().optional().nullable(),
    autoLinkEndFrame: z.boolean().optional(),
    // Model overrides (null = use Episode default)
    videoModel: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    imageGenModel: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    keyframes: z.preprocess(
        (val) => {
            if (val === null || val === undefined) return null;
            if (typeof val === "string") return val;
            try {
                return JSON.stringify(val);
            } catch {
                return null;
            }
        },
        z.string().optional().nullable()
    ),
    // Sound Design
    soundDesignSpec: z.preprocess(
        (val) => {
            if (val === null || val === undefined) return null;
            if (typeof val === "string") return val;
            try {
                return JSON.stringify(val);
            } catch {
                return null;
            }
        },
        z.string().optional().nullable()
    ),
    // Advanced Video Parameters
    motionPrompt: z.string().optional().nullable(),
    negativePrompt: z.string().optional().nullable(),
    // Timeline Control (PRD 6.2)
    timelineStart: z.number().optional().nullable(),
    subtitleInTime: z.number().optional().nullable(),
    subtitleOutTime: z.number().optional().nullable(),
    // Shot Timeline
    shotTimeline: z.string().optional().nullable(),
    shotTimelineGridImageUrl: z.string().optional().nullable(),
    // Start-frame (首帧) description and cinematic params
    startFrameDescription: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    timeOfDay: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    focalLength: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    depthOfField: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
});

// GET /api/episodes/[id]/panels/[panelId] - Get panel details
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        const panel = await prisma.panel.findFirst({
            where: { id: panelId, episodeId },
            ...panelQuery({
                includeGenerations: false, // Don't include old generations, we'll use new system
                includeSelectedGenerations: true,
                includeScene: true,
                includeEpisode: true,
                generationsTake: 10,
            }),
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        // Get generations from new ArtifactHistory system
        const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
        const { VideoArtifactService } = await import("@/lib/episode/services/videoArtifactService");

        const [imageHistory, videoHistory] = await Promise.all([
            ImageArtifactService.getImageArtifactHistory({
                resourceType: "panel",
                resourceId: panelId,
                artifactType: "PANEL_IMAGE",
                limit: 10,
            }),
            VideoArtifactService.getVideoArtifactHistory({
                resourceType: "panel",
                resourceId: panelId,
                limit: 10,
            }),
        ]);

        // Convert to old GenerationHistory format for backward compatibility
        const generations: Array<{
            id: string;
            attemptNumber: number;
            generationType: string;
            imageUrl: string | null;
            videoUrl: string | null;
            aiVideoUrl: string | null;
            videoDuration: number | null;
            videoModel: string | null;
            similarityScore: number | null;
            status: string;
            errorMessage: string | null;
            prompt: string | null;
            metadata: string | null;
            createdAt: Date;
        }> = [];

        for (const artifact of imageHistory.artifacts) {
            let similarityScore: number | null = null;
            if (artifact.metadata) {
                try {
                    const parsed = JSON.parse(artifact.metadata);
                    if (typeof parsed === "object" && parsed !== null && typeof parsed.similarityScore === "number") {
                        similarityScore = parsed.similarityScore;
                    }
                } catch {
                    // Ignore parse errors
                }
            }
            generations.push({
                id: artifact.id,
                attemptNumber: artifact.generationIndex || 1,
                generationType: "image",
                imageUrl: artifact.imageUrl,
                videoUrl: null,
                aiVideoUrl: null,
                videoDuration: null,
                videoModel: null,
                similarityScore,
                status: "SUCCESS",
                errorMessage: null,
                prompt: artifact.prompt || null,
                metadata: artifact.metadata || null,
                createdAt: artifact.createdAt,
            });
        }

        for (const artifact of videoHistory.artifacts) {
            generations.push({
                id: artifact.id,
                attemptNumber: artifact.generationIndex || 1,
                generationType: artifact.artifactType === "AI_VIDEO" ? "aiVideo" : "video",
                imageUrl: null,
                videoUrl: artifact.videoUrl || null,
                aiVideoUrl: artifact.aiVideoUrl || null,
                videoDuration: artifact.duration || null,
                videoModel: artifact.model || null,
                similarityScore: null,
                status: "SUCCESS",
                errorMessage: null,
                prompt: artifact.prompt || null,
                metadata: artifact.metadata || null,
                createdAt: artifact.createdAt,
            });
        }

        generations.sort((a, b) => {
            const dateA = new Date(a.createdAt).getTime();
            const dateB = new Date(b.createdAt).getTime();
            return dateB - dateA;
        });

        // Parse soundDesignSpec/keyframes if present
        const parsedSoundDesignSpec = panel.soundDesignSpec ? (() => {
            try {
                return JSON.parse(panel.soundDesignSpec);
            } catch {
                return panel.soundDesignSpec;
            }
        })() : undefined;

        const parsedKeyframes = panel.keyframes ? (() => {
            try {
                return JSON.parse(panel.keyframes);
            } catch {
                return panel.keyframes;
            }
        })() : undefined;

        // Build response with proper typing (panel doesn't include generations in the query)
        const response = {
            ...panel,
            generations,
            ...(parsedSoundDesignSpec !== undefined && { soundDesignSpec: parsedSoundDesignSpec }),
            ...(parsedKeyframes !== undefined && { keyframes: parsedKeyframes }),
        };

        return successResponse(response);
    } catch (error) {
        return handleApiError(error, "fetch panel");
    }
}

// PATCH /api/episodes/[id]/panels/[panelId] - Update panel
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;
        const body = await request.json();

        const validatedData = updatePanelSchema.parse(body);


        const result = await prisma.panel.updateMany({
            where: { id: panelId, episodeId },
            data: validatedData,
        });

        if (result.count === 0) {
            return notFoundResponse("Panel");
        }

        const updatedPanel = await prisma.panel.findUnique({
            where: { id: panelId },
        });

        if (!updatedPanel) {
            return notFoundResponse("Panel");
        }
        return successResponse(updatedPanel);
    } catch (error) {
        return handleApiError(error, "update panel");
    }
}

// DELETE /api/episodes/[id]/panels/[panelId] - Delete panel
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        await prisma.panel.deleteMany({
            where: { id: panelId, episodeId },
        });

        await resequencePanelOrders(episodeId);

        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete panel");
    }
}
