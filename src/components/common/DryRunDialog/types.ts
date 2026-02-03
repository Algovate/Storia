/**
 * Type definitions for DryRunDialog component
 */

export type MediaType = 'image' | 'video' | 'grid';

export type GenerationType =
    | '图像生成'
    | '视频生成'
    | 'Grid 生成'
    | '角色参考图生成'
    | '物品参考图生成'
    | '地点参考图生成'
    | '场景参考图生成';

/**
 * Metadata for dry run context display
 */
export interface DryRunMetadata {
    // Common fields
    episodeTitle?: string;
    generationType?: GenerationType;

    // Content generation fields
    sceneNumber?: number;
    sceneName?: string;
    panelOrder?: number;
    panelAction?: string;
    totalPanels?: number;

    // Resource generation fields
    characterName?: string;
    imageType?: string;
    itemName?: string;
    category?: string;
    locationName?: string;
}

/**
 * Reference image with optional metadata
 */
export interface ReferenceImage {
    data: string;
    mimeType?: string;
    label?: string;
}

/**
 * Complete dry run result data
 */
export interface DryRunResult {
    // Core fields
    panelId?: string;
    prompt?: string;
    negativePrompt?: string;
    referenceImages?: ReferenceImage[];
    model?: string;
    aspectRatio?: string;
    styleContext?: Record<string, unknown>;
    shotSpec?: Record<string, unknown>;
    inputs?: Record<string, unknown>;
    systemPrompt?: string;
    error?: string;

    // Metadata for context display
    mediaType?: MediaType;
    metadata?: DryRunMetadata;
}

/**
 * Props for DryRunDialog component
 */
export interface DryRunDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    data: DryRunResult | null;
    isLoading: boolean;
    onRun?: (data: DryRunResult) => void;
}
