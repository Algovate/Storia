/**
 * Image Resolution Resolver
 * 
 * Centralized logic for resolving image resolution from various sources:
 * 1. Explicit user input (resolution or size)
 * 2. Model default_resolution
 * 3. Provider resolution_map (by aspect ratio)
 * 4. Hardcoded fallbacks
 */

import { getImageModelCapabilities } from "@/lib/modelCapabilities";
import type { ImageGenerationInput } from "./providers/types";

/**
 * Resolve the final resolution/size for image generation
 * 
 * Priority order:
 * 1. Explicit resolution (preset: "1K", "2K", "4K")
 * 2. Explicit size (e.g., "1920x1920")
 * 3. Model default_resolution
 * 
 * @param input - Image generation input
 * @param modelName - Model name to check for default resolution
 * @returns Object with resolution and size, or undefined if not specified
 */
export function resolveImageResolution(
    input: ImageGenerationInput,
    modelName: string
): { resolution?: "1K" | "2K" | "4K"; size?: string } {
    // Priority 1: Explicit resolution (preset)
    if (input.resolution) {
        return { resolution: input.resolution };
    }

    // Priority 2: Explicit size
    if (input.size) {
        return { size: input.size };
    }

    // Priority 3: Model default resolution
    // Only apply default resolution if NO aspect ratio is provided
    // Otherwise, let the provider handle aspect ratio mapping
    const modelCapabilities = getImageModelCapabilities(modelName);
    if (!input.aspectRatio && modelCapabilities.defaultResolution) {
        return { size: modelCapabilities.defaultResolution };
    }

    // No resolution specified
    return {};
}

/**
 * Infer aspect ratio from resolution string
 * 
 * @param resolution - Resolution string (e.g., "1920x1920", "2560x1440")
 * @returns Aspect ratio string or undefined if cannot be inferred
 */
export function inferAspectRatioFromResolution(resolution: string): string | undefined {
    const [width, height] = resolution.split("x").map(Number);

    if (!width || !height || isNaN(width) || isNaN(height)) {
        return undefined;
    }

    const ratio = width / height;
    const tolerance = 0.01;

    if (Math.abs(ratio - 1) < tolerance) return "1:1";
    if (Math.abs(ratio - 16 / 9) < tolerance) return "16:9";
    if (Math.abs(ratio - 9 / 16) < tolerance) return "9:16";
    if (Math.abs(ratio - 4 / 3) < tolerance) return "4:3";
    if (Math.abs(ratio - 3 / 4) < tolerance) return "3:4";

    return undefined;
}

/**
 * Map aspect ratio to resolution using model-specific resolution map
 * 
 * @param modelName - The model name to get resolution map from
 * @param aspectRatio - The aspect ratio (e.g., "16:9")
 * @returns The mapped resolution (e.g., "2560x1440") or undefined if no mapping exists
 * 
 * @example
 * ```typescript
 * const resolution = mapAspectRatioToResolution("doubao-seedream-4-5", "16:9");
 * // Returns "2560x1440" (from model's resolution_map in models.yaml)
 * ```
 */
export function mapAspectRatioToResolution(
    modelName: string,
    aspectRatio?: string
): string | undefined {
    if (!aspectRatio) {
        return undefined;
    }

    try {
        const caps = getImageModelCapabilities(modelName);

        if (!caps.resolutionMap) {
            return undefined;
        }

        return caps.resolutionMap[aspectRatio];
    } catch (error) {
        // Model not found in capabilities, return undefined
        console.warn(`[resolutionResolver] Could not get capabilities for model: ${modelName}`, error);
        return undefined;
    }
}
