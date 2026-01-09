import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, successResponse } from "@/lib/apiUtils";
import { createSeriesSchema } from "@/lib/schemas/seriesSchemas";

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

// GET /api/series - List all series with basic counts
export async function GET() {
    try {
        const series = await prisma.series.findMany({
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
        const body = await request.json();
        const data = createSeriesSchema.parse(body);

        const series = await prisma.series.create({
            data: {
                name: data.name,
                description: data.description,
                stylePreset: data.stylePreset,
                styleDetail: data.styleDetail,
                globalNegativePrompt: data.globalNegativePrompt,
                consistencyProfile: toJsonString(data.consistencyProfile),
                bgmConfig: toJsonString(data.bgmConfig),
                narratorVoiceConfig: toJsonString(data.narratorVoiceConfig),
                ttsModel: data.ttsModel ?? undefined,
                colorPalette: toJsonString(data.colorPalette),
                lightingStyle: data.lightingStyle ?? undefined,
                textureStyle: data.textureStyle ?? undefined,
                dialogueRules: toJsonString(data.dialogueRules),
                propsConfig: toJsonString(data.propsConfig),
                cameraLanguage: toJsonString(data.cameraLanguage),
                terminology: toJsonString(data.terminology),
                toneGuideline: data.toneGuideline ?? undefined,
                productionLocks: toJsonString(data.productionLocks),
                qaChecks: toJsonString(data.qaChecks),
                imageResolution: data.imageResolution ?? undefined,
                imageGenModel: data.imageGenModel ?? undefined,
                highFidelityMode: data.highFidelityMode ?? false,
                videoModel: data.videoModel ?? undefined,
                representationType: data.representationType ?? undefined,
                sandiaoMode: data.sandiaoMode ?? false,
            },
        });

        return successResponse(series, 201);
    } catch (error) {
        return handleApiError(error, "create series");
    }
}
