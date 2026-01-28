
import { AIProvider, GenerateContentParams, UnifiedResponse, VideoGenerationInput, VideoGenerationOutput } from "./types";

export class ApimartProvider implements AIProvider {
    id = "apimart";

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        throw new Error("ApimartProvider does not support text generation");
    }

    async generateVideo(input: VideoGenerationInput): Promise<VideoGenerationOutput> {
        // Import debug logger
        const { debug, error: logError } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => { }, error: () => { } }));

        // Map model override to the specific adapter
        const modelId = input.modelOverride || 'apimart-sora-2';

        debug(`[ApimartProvider] generateVideo with model: ${modelId}`);

        // Determine which adapter to use based on model ID
        let adapterModule;
        try {
            const modelIdLower = modelId.toLowerCase();

            if (modelIdLower.includes('sora')) {
                const { ApimartSora2Adapter } = await import('@/lib/video/adapters/apimart/apimartSora2Adapter');
                adapterModule = new ApimartSora2Adapter();
            } else if (modelIdLower.includes('wan')) {
                const { ApimartWan26Adapter } = await import('@/lib/video/adapters/apimart/apimartWan26Adapter');
                adapterModule = new ApimartWan26Adapter();
            } else if (modelIdLower.includes('veo')) {
                const { ApimartVeo3Adapter } = await import('@/lib/video/adapters/apimart/apimartVeo3Adapter');
                adapterModule = new ApimartVeo3Adapter();
            } else if (modelIdLower.includes('hailuo')) {
                const { ApimartHailuoAdapter } = await import('@/lib/video/adapters/apimart/apimartHailuoAdapter');
                adapterModule = new ApimartHailuoAdapter();
            } else if (modelIdLower.includes('seedance')) {
                const { ApimartSeedanceAdapter } = await import('@/lib/video/adapters/apimart/apimartSeedanceAdapter');
                adapterModule = new ApimartSeedanceAdapter();
            } else if (modelIdLower.includes('doubao')) {
                const { ApimartDoubaoAdapter } = await import('@/lib/video/adapters/apimart/apimartDoubaoAdapter');
                adapterModule = new ApimartDoubaoAdapter();
            } else {
                throw new Error(`Unknown Apimart model: ${modelId}`);
            }
        } catch (error) {
            const errorMsg = error instanceof Error ? error.message : `Failed to load adapter for model ${modelId}`;
            logError(`[ApimartProvider] Error loading adapter: ${errorMsg}`);
            throw new Error(errorMsg);
        }

        // Convert VideoGenerationInput to VideoShotSpec
        const spec: import("@/types/shotSpec").VideoShotSpec = {
            id: 'temp-id',
            panelId: 'temp-panel-id',
            type: 'video',
            status: 'pending',
            inputs: {
                positivePrompt: input.prompt || "",
                ...(input.startFrame || input.image ? { startImage: input.startFrame || input.image } : {}),
                ...(input.endFrame ? { endImage: input.endFrame } : {}),
                ...(input.characterReference ? { characterReferenceUrl: input.characterReference } : {}),
            },
            parameters: {
                model: modelId as import("@/types/shotSpec").VideoModel,
                duration: input.duration || 5,
                aspectRatio: (input.aspectRatio || "16:9") as "16:9" | "9:16" | "1:1",
                resolution: input.resolution as "720p" | "1080p" | undefined,
            },
            vendorParams: {
                withAudio: input.withAudio
            }
        };

        debug(`[ApimartProvider] generateVideo calling adapter with model: ${spec.parameters.model}`);

        const result = await adapterModule.generate(spec);

        if (!result.success || !result.taskId) {
            const errorMsg = result.error || "Unknown video generation error";
            logError(`[ApimartProvider] Video generation failed: ${errorMsg}`);
            const error = new Error(errorMsg);
            if (result.debug) {
                (error as any).debug = result.debug;
            }
            throw error;
        }

        return {
            taskId: result.taskId,
            mimeType: "video/mp4",
            debug: result.debug
        };
    }
}
