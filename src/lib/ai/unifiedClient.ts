
import { resolveModelProvider } from "./modelRegistry";
import { getProvider } from "./providers";
import { GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput } from "./providers/types";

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
            const requestedModel = input.modelOverride || "image"; // pseudo default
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
