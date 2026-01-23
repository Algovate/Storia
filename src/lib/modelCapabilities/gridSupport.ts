import type { VideoModelCapabilities } from './types';

/**
 * Checks if the model supports grid image generation for multi-shot narrative
 * 
 * Grid generation requires:
 * - supportsMultiShotNarrative: true
 * - multiShotNarrativeType: 'text+image'
 * - supportsReferenceImage: true
 * 
 * @param modelCapabilities - The video model capabilities to check
 * @returns true if grid generation is supported, false otherwise
 */
export function canGenerateGrid(modelCapabilities: VideoModelCapabilities | null | undefined): boolean {
    if (!modelCapabilities) return false;
    
    const supportsMultiShot = modelCapabilities.supportsMultiShotNarrative ?? false;
    const multiShotType = modelCapabilities.multiShotNarrativeType;
    const supportsRefImage = modelCapabilities.supportsReferenceImage ?? false;
    
    // Grid requires text+image type AND reference image support
    return supportsMultiShot && multiShotType === 'text+image' && supportsRefImage;
}
