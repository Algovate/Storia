/**
 * Formatting utilities for DryRunDialog
 */

import type { MediaType, GenerationType } from '../types';

/**
 * Get display label for media type
 */
export function getMediaTypeLabel(mediaType?: MediaType): string {
    switch (mediaType) {
        case 'image':
            return '图像';
        case 'video':
            return '视频';
        case 'grid':
            return 'Grid 生成';
        default:
            return '未知';
    }
}

/**
 * Format scene display text
 */
export function formatSceneText(sceneNumber?: number, sceneName?: string): string | null {
    if (sceneNumber === undefined) return null;

    let text = `#${sceneNumber}`;
    if (sceneName) {
        text += ` - ${sceneName}`;
    }
    return text;
}

/**
 * Format panel display text
 */
export function formatPanelText(panelOrder?: number, totalPanels?: number): string | null {
    if (panelOrder === undefined) return null;

    let text = `#${panelOrder}`;
    if (totalPanels) {
        text += ` / ${totalPanels}`;
    }
    return text;
}

/**
 * Check if metadata should be displayed
 */
export function hasMetadata(metadata?: Record<string, unknown>): boolean {
    if (!metadata) return false;
    return Object.values(metadata).some(value => value !== undefined && value !== null);
}
