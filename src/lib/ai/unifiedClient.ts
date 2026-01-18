
import { resolveModelProvider } from "./modelRegistry";
import { getProvider } from "./providers";
import type { GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput } from "./providers/types";
import { DEFAULT_IMAGE_MODEL } from "@/lib/config/constants";

export class UnifiedAIClient {
    public models = {
        generateContent: async (params: GenerateContentParams): Promise<UnifiedResponse> => {
            const { providerId, realModelId } = resolveModelProvider(params.model);

            const provider = getProvider(providerId);

            // Call provider with the resolved actual model ID
            return provider.generateContent({
                ...params,
                model: realModelId
            });
        },

        generateImage: async (input: ImageGenerationInput): Promise<ImageGenerationOutput> => {
            // Determine model to use
            const requestedModel = input.modelOverride || DEFAULT_IMAGE_MODEL;
            const { providerId, realModelId, modelName } = resolveModelProvider(requestedModel);

            // Output model information for visibility
            const displayName = modelName || requestedModel;
            console.log(`[UnifiedClient] Using model: ${displayName} (${providerId}/${realModelId})`);

            // Debug logging (more detailed)
            const { debug } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => {} }));
            debug(`[UnifiedClient] generateImage request. Input model: ${requestedModel}, Resolved Provider: ${providerId}, Real Model: ${realModelId}`);

            const provider = getProvider(providerId);

            if (!provider.generateImage) {
                console.error(`[UnifiedClient] Provider ${providerId} does not support image generation`);
                throw new Error(`Provider ${providerId} does not support image generation`);
            }

            return provider.generateImage({
                ...input,
                modelOverride: realModelId
            });
        },

        editImage: async (input: import("./providers/types").ImageEditInput): Promise<import("./providers/types").ImageGenerationOutput> => {
            // Determine model to use (defaults to edit model if not specified)
            const requestedModel = input.modelOverride || "doubao-seededit-3-0-i2i";
            const { providerId, realModelId } = resolveModelProvider(requestedModel);

            const provider = getProvider(providerId);

            if (!provider.editImage) {
                throw new Error(`Provider ${providerId} does not support image editing`);
            }

            return provider.editImage({
                ...input,
                modelOverride: realModelId
            });
        }
    };
}

export const unifiedAI = new UnifiedAIClient();
