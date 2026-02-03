/**
 * Image classification utilities for DryRunDialog
 */

import type { ReferenceImage } from '../types';

export type ImageType = 'start' | 'char' | 'scene' | 'prop' | 'grid' | 'other';

export interface ClassifiedImage {
    data: string;
    label: string;
    type: ImageType;
    mimeType?: string;
}

export interface GroupedImages {
    start: ClassifiedImage[];
    char: ClassifiedImage[];
    scene: ClassifiedImage[];
    prop: ClassifiedImage[];
    grid: ClassifiedImage[];
    other: ClassifiedImage[];
}

/**
 * Classify all reference images and input images
 */
export function classifyReferenceImages(
    referenceImages: ReferenceImage[] = [],
    inputs: Record<string, unknown> = {}
): ClassifiedImage[] {
    const classified: ClassifiedImage[] = [];

    // Classify reference images
    for (const img of referenceImages) {
        const type = detectImageType(img.label);
        classified.push({
            data: img.data,
            label: img.label || 'Reference',
            type,
            mimeType: img.mimeType
        });
    }

    // Add input images (start/end frames)
    classified.push(...extractInputImages(inputs));

    return classified;
}

/**
 * Detect image type based on label
 */
export function detectImageType(label?: string): ImageType {
    if (!label) return 'other';

    const lowerLabel = label.toLowerCase();

    // Grid/Timeline
    if (lowerLabel.includes('grid') || lowerLabel.includes('拼图') || lowerLabel.includes('timeline')) {
        return 'grid';
    }

    // Character references
    if (lowerLabel.startsWith('ref_char') || lowerLabel.includes('char') || lowerLabel.includes('角色')) {
        return 'char';
    }

    // Scene/Location references
    if (lowerLabel.startsWith('ref_scene') || lowerLabel.includes('scene') || lowerLabel.includes('场景')) {
        return 'scene';
    }

    // Item/Prop references
    if (lowerLabel.startsWith('ref_prop') || lowerLabel.includes('prop') || lowerLabel.includes('item') || lowerLabel.includes('物品')) {
        return 'prop';
    }

    return 'other';
}

/**
 * Extract images from inputs object (start/end frames)
 */
function extractInputImages(inputs: Record<string, unknown>): ClassifiedImage[] {
    const images: ClassifiedImage[] = [];

    // Start frame
    if (inputs.image_url && typeof inputs.image_url === 'string') {
        images.push({
            data: inputs.image_url,
            label: '起始帧 (Start Frame)',
            type: 'start'
        });
    }

    // End frame
    if (inputs.last_frame_url && typeof inputs.last_frame_url === 'string') {
        images.push({
            data: inputs.last_frame_url,
            label: '结束帧 (End Frame)',
            type: 'start' // Group with start frames
        });
    }

    return images;
}

/**
 * Group classified images by type
 */
export function groupImagesByType(images: ClassifiedImage[]): GroupedImages {
    const grouped: GroupedImages = {
        start: [],
        char: [],
        scene: [],
        prop: [],
        grid: [],
        other: []
    };

    for (const img of images) {
        grouped[img.type].push(img);
    }

    return grouped;
}

/**
 * Find grid image from references or inputs
 */
export function findGridImage(
    referenceImages: ReferenceImage[] = [],
    inputs: Record<string, unknown> = {}
): ClassifiedImage | null {
    // Check reference images first
    const gridImg = referenceImages.find(img =>
        img.label?.includes('多镜头叙事 Grid') ||
        img.label?.includes('参考拼图') ||
        img.label?.includes('Shot Timeline Grid')
    );

    if (gridImg) {
        return {
            data: gridImg.data,
            label: gridImg.label || '多镜头叙事 Grid (参考拼图)',
            type: 'grid',
            mimeType: gridImg.mimeType
        };
    }

    // Check inputs
    if (inputs.shotTimelineGridImageUrl && typeof inputs.shotTimelineGridImageUrl === 'string') {
        return {
            data: inputs.shotTimelineGridImageUrl,
            label: '多镜头叙事 Grid (参考拼图)',
            type: 'grid'
        };
    }

    return null;
}
