import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import { AsyncTaskType, Prisma } from "@prisma/client";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/api/utils";
import { getStyleContext } from "@/lib/style/composer";
import type { RepresentationType } from "@/lib/style/profiles";
import { loadStyleReferenceImages } from "@/lib/tasks/handlers/image/utils";
import { episodeStyleSelect } from "@/lib/style/queries";
import { validateAndFetchLocation, updateLocationDetails } from "@/lib/api/episodes/locations/utils";

const generateLocationSchema = z.object({
    regenerate: z.boolean().optional(),
    description: z.string().nullable().optional(),
    setting: z.string().nullable().optional(),
    mood: z.string().nullable().optional(),
    locationName: z.string().nullable().optional(),
    dryRun: z.boolean().optional(),
});

type EpisodeWithStyleContext = Prisma.EpisodeGetPayload<{
    select: typeof episodeStyleSelect
}> & {
    series: {
        styleLocks?: string | null
    } | null
};

// POST /api/episodes/[id]/locations/[locationId]/generate - Generate location image (async)
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const { id: episodeId, locationId } = await getRouteParams(params);
        console.log(`[generate-location] Processing request for episodeId=${episodeId}, locationId=${locationId}`);
        const body = await request.json().catch(() => ({}));
        const requestData = generateLocationSchema.parse(body);

        // 1. Validate and fetch location
        const validationResult = await validateAndFetchLocation(episodeId, locationId);
        if (validationResult.response) {
            return validationResult.response;
        }
        const location = validationResult.location!; // Safe assertion due to check above

        console.log(`[generate-location] Location found: ${location.name}`);

        // Fetch episode config
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Resolve generic fields with fallbacks
        const description = requestData.description ?? location.description;
        const setting = requestData.setting ?? location.setting;
        const mood = requestData.mood ?? location.mood;
        const locationName = requestData.locationName ?? location.name;

        // --- DRY RUN LOGIC START ---
        if (requestData.dryRun) {
            return await handleDryRun(episodeId, locationName, description, setting, mood);
        }
        // --- DRY RUN LOGIC END ---

        // 2. Update location details if provided
        await updateLocationDetails(locationId, requestData);

        // 3. Create async task
        const task = await createGenerationTask(
            episodeId,
            locationId,
            locationName,
            description,
            setting,
            mood,
            episode
        );

        return successResponse({
            taskId: task.id,
            message: "Location image generation started",
        }, 202);

    } catch (error) {
        console.error(`[generate-location] Error:`, error);
        return handleApiError(error, "generate location image");
    }
}

/**
 * Create the async generation task
 */
async function createGenerationTask(
    episodeId: string,
    locationId: string,
    locationName: string | null,
    description: string | null | undefined,
    setting: string | null | undefined,
    mood: string | null | undefined,
    episode: { imageGenModel?: string, aspectRatio?: string }
) {
    return await prisma.asyncTask.create({
        data: {
            episodeId,
            type: AsyncTaskType.IMAGE_GENERATION,
            status: "PENDING",
            metadata: JSON.stringify({
                subType: "LOCATION_REF",
                locationId,
                locationName,
                description: description || "",
                setting: setting || "",
                mood: mood || "",
                imageGenModel: episode.imageGenModel,
                aspectRatio: episode.aspectRatio,
            }),
        },
    });
}

async function handleDryRun(
    episodeId: string,
    locationName: string | null,  // Can be null from request, will be converted to empty string for API
    description: string | null | undefined,
    setting: string | null | undefined,
    mood: string | null | undefined
) {
    // Load episode with series for style context
    // We cast to EpisodeWithStyleContext to support styleLocks while keeping type safety for other fields
    // We also explicitly include 'styleLocks: true' in the query via any cast to bypass strict Prisma type check
    // This allows the query to run correctly if the field exists in the DB, even if the client type is stale
    const episodeWithSeries = await prisma.episode.findUnique({
        where: { id: episodeId },
        select: episodeStyleSelect as any
    }) as unknown as EpisodeWithStyleContext | null;

    if (!episodeWithSeries) {
        return notFoundResponse("Episode");
    }

    // 1. Resolve Style Context
    const styleContext = getStyleContext({
        ...episodeWithSeries,
        representationType: episodeWithSeries.representationType as RepresentationType,
        series: episodeWithSeries.series
    });

    // 2. Load style reference images
    const styleReferenceImageDataArray = await loadStyleReferenceImages(
        episodeWithSeries.styleReferenceImages,
        episodeWithSeries.series?.styleReferenceImages,
        undefined,
        undefined,
        "location-dry-run"
    );

    // Fix: Prepend Data URI scheme to raw base64 data to prevent 431 Request Header Fields Too Large errors
    const processedStyleReferenceImages = styleReferenceImageDataArray.map(img =>
        img.startsWith("data:") ? img : `data:image/png;base64,${img}`
    );

    // 3. Prepare generation context
    // Note: prepareLocationGenerationContext requires a non-null string, so we convert null to empty string
    const { prepareLocationGenerationContext } = await import("@/lib/ai/imageGenerator");
    const context = await prepareLocationGenerationContext(
        locationName ?? "", // Convert null to empty string (required by API)
        description ?? undefined,
        setting ?? undefined,
        mood ?? undefined,
        styleContext,
        processedStyleReferenceImages.length > 0 ? processedStyleReferenceImages : undefined,
        episodeWithSeries.imageGenModel,
        episodeWithSeries.aspectRatio
    );

    return successResponse({
        dryRun: true,
        prompt: context.prompt,
        referenceImages: context.referenceImages,
        inputs: context.inputs,

        // Metadata for dry run display
        mediaType: 'image' as const,
        metadata: {
            episodeTitle: episodeWithSeries.name,
            locationName: locationName || undefined,
            generationType: '地点参考图生成',
        }
    });
}
