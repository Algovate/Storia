
import { AIProvider, GenerateContentParams, UnifiedResponse, VideoGenerationInput, VideoGenerationOutput } from "./types";
import { getGPTProtoAdapterName } from "@/lib/video/adapters/gptproto/utils";

export class GPTProtoProvider implements AIProvider {
    id = "gptproto";

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        throw new Error("GPTProtoProvider does not support text generation");
    }

    async generateVideo(input: VideoGenerationInput): Promise<VideoGenerationOutput> {
        // Import debug logger
        const { debug, error: logError } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => { }, error: () => { } }));

        // Ensure adapters are loaded (this triggers registration)
        await import('@/lib/video/adapters/loadAdapters');

        // Dynamically import the getVideoAdapter function
        const { getVideoAdapter } = await import('@/lib/video/adapters/index');

        // modelOverride is the model_id from models.yaml (e.g., "sora-2")
        // We need to convert it to the adapter name (e.g., "gptproto-sora2")
        const modelId = input.modelOverride || 'sora-2';
        const adapterName = getGPTProtoAdapterName(modelId);

        console.log(`[GPTProtoProvider] Resolved model: ${modelId} -> adapter: ${adapterName}`);

        const adapter = getVideoAdapter(adapterName);

        // Use the full model name for the spec (e.g., "gptproto-sora-2")
        const fullModelName = `gptproto-${modelId}`;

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
                model: fullModelName as import("@/types/shotSpec").VideoModel,
                duration: input.duration || 8,
                aspectRatio: (input.aspectRatio || "16:9") as "16:9" | "9:16" | "1:1",
            },
            vendorParams: {
                // GPTProto specific params if any
            }
        };

        debug(`[GPTProtoProvider] generateVideo calling adapter with model: ${spec.parameters.model}`);

        const result = await adapter.generate(spec);

        if (!result.success || !result.taskId) {
            const errorMsg = result.error || "Unknown video generation error";
            logError(`[GPTProtoProvider] Video generation failed: ${errorMsg}`);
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
