import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import { AsyncTaskType, Prisma } from "@prisma/client";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    errorResponse,
} from "@/lib/api/utils";
import { getStyleContext } from "@/lib/style/composer";
import type { RepresentationType } from "@/lib/style/profiles";
import { loadStyleReferenceImages } from "@/lib/tasks/handlers/image/utils";

const generateLocationSchema = z.object({
    regenerate: z.boolean().optional(),
    description: z.string().nullable().optional(),
    setting: z.string().nullable().optional(),
    mood: z.string().nullable().optional(),
    locationName: z.string().nullable().optional(),
    dryRun: z.boolean().optional(),
});

// Type definition for the query result with safe patch for styleLocks
// We define the select object to reuse it for both runtime query and compile-time type inference
const episodeStyleSelect = {
    representationType: true,
    stylePreset: true,
    styleDetail: true,
    globalNegativePrompt: true,
    colorPalette: true,
    lightingStyle: true,
    textureStyle: true,
    cinematicStyle: true,
    toneGuideline: true,
    styleReferenceImages: true,
    imageGenModel: true,
    aspectRatio: true,
    series: {
        select: {
            representationType: true,
            stylePreset: true,
            styleDetail: true,
            globalNegativePrompt: true,
            colorPalette: true,
            lightingStyle: true,
            textureStyle: true,
            cinematicStyle: true,
            toneGuideline: true,
            styleReferenceImages: true,
            styleLocks: true
        }
    }
};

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
 * Validates existence of location and returns it. 
 * If validation fails (not found, wrong episode, etc), returns an error response.
 */
async function validateAndFetchLocation(episodeId: string, locationId: string) {
    const location = await prisma.episodeLocation.findFirst({
        where: { id: locationId, episodeId },
    });

    if (location) {
        return { location };
    }

    // Error handling logic for missing location
    // Check if location exists but belongs to a different episode
    const locationAnywhere = await prisma.episodeLocation.findUnique({
        where: { id: locationId },
        select: { id: true, episodeId: true, name: true },
    });

    if (locationAnywhere) {
        console.log(`[generate-location] Location exists but belongs to different episode: locationId=${locationId}, belongsTo=${locationAnywhere.episodeId}, requestedFor=${episodeId}`);
        return { response: errorResponse(`Location "${locationAnywhere.name}" belongs to a different episode`, 400) };
    }

    // Check if it's a series location that needs to be promoted
    const seriesLocation = await prisma.seriesLocation.findUnique({
        where: { id: locationId },
        select: { id: true, name: true },
    });

    if (seriesLocation) {
        console.log(`[generate-location] Location ID is a series location, not an episode location: locationId=${locationId}`);
        return { response: errorResponse(`Location "${seriesLocation.name}" is a series location. Please use it in this episode first to create an episode location.`, 400) };
    }

    // Check if it's a scene ID (common mistake - scene IDs being passed instead of location IDs)
    const scene = await prisma.scene.findFirst({
        where: { id: locationId },
        include: {
            story: {
                select: { episodeId: true }
            }
        }
    });

    if (scene) {
        const sceneEpisodeId = scene.story?.episodeId;
        if (sceneEpisodeId === episodeId) {
            console.log(`[generate-location] Location ID is actually a scene ID: locationId=${locationId}, sceneId=${locationId}, episodeId=${episodeId}`);
            return {
                response: errorResponse(
                    `The provided ID is a scene ID, not a location ID. Scenes cannot generate location images directly. ` +
                    `Please use the scene's linked location (episodeLocationId) or create a location first.`,
                    400
                )
            };
        } else {
            console.log(`[generate-location] Scene ID belongs to different episode: locationId=${locationId}, sceneEpisodeId=${sceneEpisodeId}, requestedFor=${episodeId}`);
            return { response: errorResponse(`Scene belongs to a different episode`, 400) };
        }
    }

    console.log(`[generate-location] Location not found anywhere: locationId=${locationId}, episodeId=${episodeId}`);
    return { response: notFoundResponse("EpisodeLocation") };
}

/**
 * Updates location details in DB if request fields are provided
 * Allows explicit null values to clear fields (unlike || undefined which converts null to undefined)
 */
async function updateLocationDetails(
    locationId: string,
    requestData: z.infer<typeof generateLocationSchema>
) {
    if (requestData.description !== undefined || requestData.setting !== undefined ||
        requestData.mood !== undefined || requestData.locationName !== undefined) {
        // Build update data object, only including fields that are explicitly provided (not undefined)
        // This allows null values to be set explicitly to clear nullable fields
        // Note: name is required (String), so we only update it if a non-null value is provided
        const updateData: Prisma.EpisodeLocationUpdateInput = {};
        
        if (requestData.locationName !== undefined) {
            // name is required, so only update if not null
            if (requestData.locationName !== null) {
                updateData.name = requestData.locationName;
            }
        }
        if (requestData.description !== undefined) {
            updateData.description = requestData.description; // Can be null to clear
        }
        if (requestData.setting !== undefined) {
            updateData.setting = requestData.setting; // Can be null to clear
        }
        if (requestData.mood !== undefined) {
            updateData.mood = requestData.mood; // Can be null to clear
        }
        
        await prisma.episodeLocation.update({
            where: { id: locationId },
            data: updateData,
        });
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
    });
}
