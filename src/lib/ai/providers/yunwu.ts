
import { AIProvider, GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput, ImageEditInput } from "./types";

export class YunwuProvider implements AIProvider {
    id = "yunwu";

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        throw new Error("YunwuProvider does not support text generation");
    }

    async generateVideo(input: import("./types").VideoGenerationInput): Promise<import("./types").VideoGenerationOutput> {
        // Import debug logger
        const { debug, error: logError } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => { }, error: () => { } }));

        // Dynamically import adapters in parallel
        const [
            { createYunwuAdapter },
            { createVeoAdapter }
        ] = await Promise.all([
            import('@/lib/video/adapters/yunwu/index'),
            import('@/lib/video/adapters/yunwu/veoAdapter')
        ]);

        // Select adapter based on model
        const modelName = input.modelOverride || 'yunwu-sora-2';
        const adapter = modelName.startsWith('yunwu-veo') || modelName.startsWith('veo')
            ? createVeoAdapter(modelName)
            : createYunwuAdapter();

        // Convert VideoGenerationInput to VideoShotSpec
        const spec: import("@/types/shotSpec").VideoShotSpec = {
            id: 'temp-id',
            panelId: 'temp-panel-id',
            type: 'video',
            status: 'pending',
            inputs: {
                positivePrompt: input.prompt || "",
                ...(input.startFrame || input.image ? { startImage: input.startFrame || input.image } : {}),
                // characterReferenceUrl is mapped from characterReference
                ...(input.characterReference ? { characterReferenceUrl: input.characterReference } : {}),
            },
            parameters: {
                model: (input.modelOverride || 'yunwu-sora-2') as import("@/types/shotSpec").VideoModel,
                duration: input.duration || 5,
                aspectRatio: (input.aspectRatio || "16:9") as "16:9" | "9:16" | "1:1",
            },
            vendorParams: {
                // Yunwu specific params if any, e.g. style
            }
        };

        debug(`[YunwuProvider] generateVideo calling adapter with model: ${spec.parameters.model}`);

        const result = await adapter.generate(spec);

        if (!result.success || !result.taskId) {
            const errorMsg = result.error || "Unknown video generation error";
            logError(`[YunwuProvider] Video generation failed: ${errorMsg}`);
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
