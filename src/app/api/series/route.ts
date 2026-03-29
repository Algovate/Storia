import { NextRequest, NextResponse } from "next/server";
import { getEffectiveModel } from "@/lib/config/loader";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse } from "@/lib/api/utils";
import { createSeriesSchema } from "@/lib/series/validation";
import { getCurrentUser } from "@/lib/auth/utils";
import { toJsonString } from "@/lib/utils/serialization";
import { SeriesService } from "@/lib/series/service";

export const dynamic = "force-dynamic";

// GET /api/series - List all series with basic counts (filtered by user)
export async function GET() {
    try {
        const user = await getCurrentUser();

        // Build where clause: non-admins see only their own data or public data
        const whereClause = user && user.role !== "admin"
            ? { OR: [{ userId: user.id }, { userId: null }] }
            : {};

        const series = await prisma.series.findMany({
            where: whereClause,
            orderBy: { updatedAt: "desc" },
            include: {
                _count: {
                    select: { episodes: true, characters: true, locations: true },
                },
            },
        });
        
        return successResponse(series.map(s => SeriesService.parseSeriesFields(s)));
    } catch (error) {
        return handleApiError(error, "fetch series");
    }
}

// POST /api/series - Create a new series
export async function POST(request: NextRequest) {
    try {
        let user;
        let validUserId: string | undefined = undefined;

        try {
            user = await getCurrentUser();
            if (user?.id) {
                const dbUser = await prisma.user.findUnique({
                    where: { id: user.id },
                    select: { id: true }
                });
                if (dbUser) {
                    validUserId = dbUser.id;
                }
            }
        } catch (e) {
            console.warn("Failed to get current user for series creation:", e);
        }

        const body = await request.json();
        const data = createSeriesSchema.parse(body);

        const series = await prisma.series.create({
            data: {
                name: data.name,
                description: data.description,
                userId: validUserId,
                stylePreset: data.stylePreset,
                styleDetail: data.styleDetail,
                globalNegativePrompt: data.globalNegativePrompt,
                consistencyProfile: toJsonString(data.consistencyProfile),
                bgmConfig: toJsonString(data.bgmConfig),
                narratorVoiceConfig: toJsonString(data.narratorVoiceConfig),
                ttsModel: data.ttsModel ?? getEffectiveModel("tts"),
                colorPalette: toJsonString(data.colorPalette),
                lightingStyle: data.lightingStyle ?? undefined,
                textureStyle: data.textureStyle ?? undefined,
                dialogueRules: toJsonString(data.dialogueRules),
                propsConfig: toJsonString(data.propsConfig),
                cinematicStyle: data.cinematicStyle as string | undefined,
                soraGenerationStyle: data.soraGenerationStyle ?? undefined,
                terminology: toJsonString(data.terminology),
                toneGuideline: data.toneGuideline ?? undefined,
                productionLocks: toJsonString(data.productionLocks),
                qaChecks: toJsonString(data.qaChecks),
                imageResolution: data.imageResolution ?? undefined,
                imageGenModel: data.imageGenModel ?? getEffectiveModel("image_generation"),
                referenceImageGenModel: data.referenceImageGenModel ?? undefined,
                imageEditModel: data.imageEditModel ?? undefined,
                highFidelityMode: data.highFidelityMode ?? false,
                videoModel: data.videoModel ?? getEffectiveModel("video_generation"),
                representationType: data.representationType ?? undefined,
                panelingStrategy: data.panelingStrategy ?? undefined,
                productionStrategy: data.productionStrategy ?? undefined,
                sanitizationConfig: toJsonString(data.sanitizationConfig),
                targetDuration: data.targetDuration ?? undefined,
                aspectRatio: data.aspectRatio ?? undefined,
            },
        });

        return successResponse(SeriesService.parseSeriesFields(series), 201);
    } catch (error) {
        return handleApiError(error, "create series");
    }
}
