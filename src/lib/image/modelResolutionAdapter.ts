/**
 * Model Resolution Adapter
 * Handles resolution adjustments based on model requirements
 */

import { getProvidersConfig } from "@/lib/config/server";
import { resolveModelProvider } from "@/lib/ai/modelRegistry";
import { getPixelCount, scaleResolutionToMinPixels } from "./resolutionUtils";

/**
 * Check if a resolution meets the model's minimum pixel requirement
 * and adjust if necessary
 * 
 * @param resolution - Target resolution string (e.g., "1280x720")
 * @param modelName - Model name to check requirements for
 * @returns Adjusted resolution string if needed, or original resolution
 */
export function adaptResolutionForModel(resolution: string, modelName: string): string {
    try {
        // Resolve model provider to check if it has specific requirements
        const { providerId } = resolveModelProvider(modelName);
        
        // Check if it's a volcengine model (which has min_pixels requirement)
        if (providerId === 'volcengine') {
            return adaptResolutionForVolcengine(resolution);
        }
        
        // For other providers, return original resolution
        return resolution;
    } catch {
        // If we can't check model requirements, use the configured resolution
        // This is a non-fatal error, so we just continue
        return resolution;
    }
}

/**
 * Adapt resolution for Volcengine models (which have min_pixels requirement)
 * 
 * @param resolution - Target resolution string
 * @returns Adjusted resolution if needed, or original resolution
 */
function adaptResolutionForVolcengine(resolution: string): string {
    const providersConfig = getProvidersConfig();
    const volcengineImageConfig = providersConfig.volcengine?.image;
    
    if (!volcengineImageConfig?.min_pixels) {
        return resolution; // No requirement specified
    }
    
    const minPixels = volcengineImageConfig.min_pixels;
    const currentPixels = getPixelCount(resolution);
    
    // If current resolution doesn't meet minimum requirement, scale it up
    if (currentPixels > 0 && currentPixels < minPixels) {
        const adjustedResolution = scaleResolutionToMinPixels(resolution, minPixels);
        
        console.warn(
            `[ModelResolutionAdapter] Grid resolution ${resolution} (${currentPixels.toLocaleString()}px) ` +
            `does not meet Volcengine model minimum requirement (${minPixels.toLocaleString()}px). ` +
            `Auto-adjusting to ${adjustedResolution} while maintaining aspect ratio.`
        );
        
        return adjustedResolution;
    }
    
    return resolution; // Already meets requirement
}
