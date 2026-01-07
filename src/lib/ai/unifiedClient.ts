
import { resolveModelProvider } from "./modelRegistry";
import { getProvider } from "./providers";
import type { GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput } from "./providers/types";
import { DEFAULT_IMAGE_MODEL } from "@/lib/constants";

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
            const { providerId, realModelId } = resolveModelProvider(requestedModel);

            const provider = getProvider(providerId);

            if (!provider.generateImage) {
                throw new Error(`Provider ${providerId} does not support image generation`);
            }

            return provider.generateImage({
                ...input,
                modelOverride: realModelId
            });
        }
    };
}

export const unifiedAI = new UnifiedAIClient();
