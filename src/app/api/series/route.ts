import { NextRequest } from "next/server";
import { getEffectiveModel } from "@/lib/config/loader";

export const dynamic = "force-dynamic";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse } from "@/lib/api/utils";
import { createSeriesSchema } from "@/lib/schemas/seriesSchemas";
import { getCurrentUser } from "@/lib/auth/utils";

function toJsonString(value: unknown) {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value === "string") return value;
    try {
        return JSON.stringify(value);
    } catch {
        return null;
    }
}

// GET /api/series - List all series with basic counts (filtered by user)
export async function GET() {
    try {
        const user = await getCurrentUser();

        // 构建查询条件：已登录用户只看自己的，未登录或管理员看全部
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
        return successResponse(series);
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
            // Verify user exists in DB to avoid FK violation (e.g. if DB was reset but session persists)
            if (user?.id) {
                const dbUser = await prisma.user.findUnique({
                    where: { id: user.id },
                    select: { id: true }
                });
                if (dbUser) {
                    validUserId = dbUser.id;
                } else {
                    console.warn(`User ${user.id} from session not found in DB. treating as anonymous.`);
                    user = undefined;
                }
            }
        } catch (e) {
            console.warn("Failed to get current user:", e);
        }

        const body = await request.json();
        const data = createSeriesSchema.parse(body);

        const series = await prisma.series.create({
            data: {
                name: data.name,
                description: data.description,
                userId: validUserId, // Use verified user ID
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
                sandiaoMode: data.sandiaoMode ?? false,
                productionStrategy: data.productionStrategy ?? undefined,
                sanitizationConfig: toJsonString(data.sanitizationConfig),
            },
        });

        return successResponse(series, 201);
    } catch (error) {
        console.error("Error creating series:", error);
        return handleApiError(error, "create series");
    }
}
