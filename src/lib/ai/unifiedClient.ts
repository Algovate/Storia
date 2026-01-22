
import { resolveModelProvider } from "./modelRegistry";
import { getProvider } from "./providers";
import type { GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput } from "./providers/types";
import { DEFAULT_IMAGE_MODEL } from "@/lib/config/constants";
import { logAIRequest, extractPromptFromParams, getCallerFromStack, type AIRequestInfo, type ConfigSource } from "@/lib/cli/utils/aiRequestLogger";
import { resolveImageResolution } from "./resolutionResolver";

/**
 * Context information for AI requests (optional, for verbose logging)
 */
export interface AICallContext {
    /** Caller identifier (e.g., "MotionPlanner.inferMotionFromAction") */
    caller?: string;
    /** Business description for user-facing feedback (e.g., "正在生成剧本") */
    businessDescription?: string;
    /** Configuration source information */
    configSource?: ConfigSource;
    /** Strategy used (e.g., "template-sora", "template-standard") */
    strategy?: string;
    /** Template file path (e.g., "config/templates/sora-narrative-cinema.yaml") */
    templateFile?: string;
}

export class UnifiedAIClient {
    public models = {
        generateContent: async (params: GenerateContentParams, context?: AICallContext): Promise<UnifiedResponse> => {
            const { providerId, realModelId, modelName } = resolveModelProvider(params.model);

            // Extract prompt for logging
            const prompt = extractPromptFromParams(params);

            // Log AI request in verbose mode
            if (typeof window === 'undefined') {
                // Only in Node.js environment (CLI context)
                try {
                    const { isVerbose } = await import('@/lib/cli/utils/logger');
                    if (isVerbose()) {
                        const requestInfo: AIRequestInfo = {
                            prompt,
                            model: params.model,
                            provider: providerId,
                            realModelId,
                            modelName,
                            config: params.config,
                            caller: context?.caller || getCallerFromStack(),
                            businessDescription: context?.businessDescription,
                            configSource: context?.configSource,
                            strategy: context?.strategy,
                            templateFile: context?.templateFile,
                        };
                        logAIRequest(requestInfo);
                    }
                } catch {
                    // Ignore if logger is not available (e.g., in non-CLI contexts)
                }
            }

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

            // Resolve resolution/size with priority: explicit > model default
            const resolved = resolveImageResolution(input, requestedModel);
            const finalInput: ImageGenerationInput = {
                ...input,
                ...resolved
            };

            // Output model information only in verbose mode
            try {
                const { isVerbose, verbose, debug } = await import('@/lib/cli/utils/logger').catch(() => ({
                    isVerbose: () => false,
                    verbose: () => { },
                    debug: () => { }
                }));

                if (isVerbose()) {
                    const displayName = modelName || requestedModel;
                    verbose(`[UnifiedClient] Using model: ${displayName} (${providerId}/${realModelId})`);
                    if (resolved.size && !input.resolution && !input.size) {
                        verbose(`[UnifiedClient] Using model default resolution: ${resolved.size}`);
                    }
                }

                debug(`[UnifiedClient] generateImage request. Input model: ${requestedModel}, Resolved Provider: ${providerId}, Real Model: ${realModelId}`);
            } catch {
                // Ignore if logger is not available
            }

            const provider = getProvider(providerId);

            if (!provider.generateImage) {
                console.error(`[UnifiedClient] Provider ${providerId} does not support image generation`);
                throw new Error(`Provider ${providerId} does not support image generation`);
            }

            return provider.generateImage({
                ...finalInput,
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
        },

        generateVideo: async (input: import("./providers/types").VideoGenerationInput): Promise<import("./providers/types").VideoGenerationOutput> => {
            // Determine model to use
            const requestedModel = input.modelOverride || "yunwu-sora-2";
            const { providerId, realModelId, modelName } = resolveModelProvider(requestedModel);

            // Log AI request in verbose mode
            if (typeof window === 'undefined') {
                try {
                    const { isVerbose, verbose, debug } = await import('@/lib/cli/utils/logger').catch(() => ({
                        isVerbose: () => false,
                        verbose: () => { },
                        debug: () => { }
                    }));

                    if (isVerbose()) {
                        verbose(`[UnifiedClient] Using video model: ${modelName || requestedModel} (${providerId}/${realModelId})`);
                    }
                    debug(`[UnifiedClient] generateVideo request. Input model: ${requestedModel}, Provider: ${providerId}`);
                } catch {
                    // Ignore if logger is not available
                }
            }

            const provider = getProvider(providerId);

            if (!provider.generateVideo) {
                console.error(`[UnifiedClient] Provider ${providerId} does not support video generation`);
                throw new Error(`Provider ${providerId} does not support video generation`);
            }

            return provider.generateVideo({
                ...input,
                modelOverride: realModelId
            });
        }
    };
}

export const unifiedAI = new UnifiedAIClient();
