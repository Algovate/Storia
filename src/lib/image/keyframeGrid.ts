/**
 * Keyframe Grid Generator
 * Generate timeline grid images directly from ShotTimelinePhase descriptions
 */

import type { ShotTimelinePhase } from "@/types/keyframes";
import type { StyleContext } from "@/lib/style/composer";
import { getEffectiveModel, getModelOrDefault, getGridTemplatesConfig, getGridConfig } from "@/lib/config/server";
import { unifiedAI } from "@/lib/ai/unifiedClient";
import { composeStylePrompt } from "@/lib/style/composer";
import { sanitizeGenerationText } from "@/lib/ai/generationSanitizer";
import { adaptResolutionForModel } from "./modelResolutionAdapter";
import { logger } from "@/lib/infra/logger";
import { loadImageAsBase64 } from "@/lib/panels/serverUtils";

export type GridLayout = '4grid' | '6grid' | '9grid';
export type GridLayoutOption = GridLayout | 'auto';

// =============================================================================
// Constants
// =============================================================================

/**
 * Default aspect ratio for grid generation
 */
const DEFAULT_ASPECT_RATIO = '16:9' as const;

/**
 * Reference image label types
 */
export type ReferenceImageLabelType = 'character' | 'scene' | 'item' | 'start_frame' | 'other';

/**
 * Reference image label format: "type:name" or "type" for special types
 */
export type ReferenceImageLabel =
    | `character:${string}`
    | `scene:${string}`
    | `item:${string}`
    | 'start_frame'
    | 'other';

/**
 * Reference image priority mapping
 */
const REFERENCE_IMAGE_PRIORITY: Record<ReferenceImageLabelType, number> = {
    'character': 1,
    'scene': 2,
    'item': 3,
    'start_frame': 0, // Highest priority (handled separately)
    'other': 4
};

/**
 * Default priority for unknown reference image types
 */
const DEFAULT_REFERENCE_PRIORITY = 4;

export interface ImageGenerationResult {
    imageData?: string; // Base64 data URI
    mimeType?: string;
    taskId?: string;
    prompt: string;
}

/**
 * Options for generating timeline grid images
 */
export interface TimelineGridOptions {
    /** Grid layout type or 'auto' to determine automatically */
    layout?: GridLayoutOption;
    /** Style context for prompt composition */
    styleContext?: StyleContext;
    /** Character description for visual consistency */
    characterDescription?: string;
    /** Start frame image URL (primary visual reference) */
    startFrameImageUrl?: string;
    /** Start frame description (text context for C01 / initial state) */
    startFrameDescription?: string | null;
    /** Additional reference images (characters, scenes, items) */
    referenceImages?: Array<{ data: string; mimeType: string; label: ReferenceImageLabel }>;
    /** Image generation model override */
    imageGenModel?: string;
    /** Aspect ratio for grid generation (default: "16:9") */
    aspectRatio?: string;
    /** If true, return prompt without generating image */
    dryRun?: boolean;
    /** If true, prepend a black frame placeholder at C00 */
    prependBlackFrame?: boolean;
}

/**
 * Grid layout dimensions mapping
 */
const GRID_DIMENSIONS: Record<GridLayout, { columns: number; rows: number }> = {
    '4grid': { columns: 2, rows: 2 },
    '6grid': { columns: 3, rows: 2 },
    '9grid': { columns: 3, rows: 3 },
};

/**
 * Determine the most concise grid layout based on phase count
 * Returns: '4grid' (1-4 phases), '6grid' (5-6 phases), '9grid' (7-9 phases)
 */
export function determineGridLayout(phaseCount: number): GridLayout {
    if (phaseCount <= 4) {
        return '4grid';
    } else if (phaseCount <= 6) {
        return '6grid';
    } else {
        return '9grid';
    }
}

/**
 * Determine grid layout from options and phase count
 * Validates that explicit layouts have sufficient capacity when prependBlackFrame is true
 * 
 * @param layoutOption - Layout option ('auto', specific layout, or undefined)
 * @param phaseCount - Number of phases to display
 * @param prependBlackFrame - Whether a black frame slot is needed
 * @returns Determined grid layout (may be upgraded if explicit layout is too small)
 */
function determineLayout(
    layoutOption: GridLayoutOption | undefined,
    phaseCount: number,
    prependBlackFrame: boolean
): GridLayout {
    // When prependBlackFrame is true, we need one extra slot for the black frame
    const totalSlotsNeeded = phaseCount + (prependBlackFrame ? 1 : 0);

    // Auto-determine layout if not specified or 'auto'
    if (layoutOption === 'auto' || !layoutOption) {
        return determineGridLayout(totalSlotsNeeded);
    }

    // Explicit layout specified - validate it has sufficient capacity
    const explicitLayout = layoutOption;
    const { columns, rows } = getGridDimensions(explicitLayout);
    const gridCapacity = columns * rows;
    const availableSlots = prependBlackFrame ? gridCapacity - 1 : gridCapacity;

    // If explicit layout doesn't have enough capacity, automatically upgrade
    if (phaseCount > availableSlots) {
        const upgradedLayout = determineGridLayout(totalSlotsNeeded);

        // Only warn if we had to upgrade (layout was explicitly specified)
        if (upgradedLayout !== explicitLayout) {
            logger.warn(
                `[generateTimelineGridDirectly] Explicit layout '${explicitLayout}' (capacity: ${availableSlots} phase slots) ` +
                `is insufficient for ${phaseCount} phase(s)${prependBlackFrame ? ' + 1 black frame slot' : ''} ` +
                `(requires ${totalSlotsNeeded} total slots). ` +
                `Automatically upgrading to '${upgradedLayout}' layout to accommodate all phases.`,
                {
                    context: 'determineLayout',
                    explicitLayout,
                    upgradedLayout,
                    phaseCount,
                    availableSlots,
                    totalSlotsNeeded,
                    prependBlackFrame
                }
            );
        }

        return upgradedLayout;
    }

    return explicitLayout;
}

/**
 * Validate that phases fit within grid capacity and warn if truncation is needed
 * 
 * @param phaseCount - Number of phases provided
 * @param maxPhases - Maximum phases that fit in the grid
 * @param layout - Selected grid layout
 * @param layoutOption - Original layout option
 * @param prependBlackFrame - Whether black frame is prepended
 */
function validatePhaseCapacity(
    phaseCount: number,
    maxPhases: number,
    layout: GridLayout,
    layoutOption: GridLayoutOption | undefined,
    prependBlackFrame: boolean
): void {
    if (phaseCount <= maxPhases) {
        return; // No truncation needed
    }

    const truncatedCount = phaseCount - maxPhases;
    const layoutInfo = layoutOption === 'auto' || !layoutOption
        ? `auto-selected ${layout} layout`
        : `explicit ${layout} layout`;

    logger.warn(
        `[generateTimelineGridDirectly] Phase truncation warning: ` +
        `${phaseCount} phase(s) provided, but only ${maxPhases} can fit in ${layoutInfo} ` +
        `${prependBlackFrame ? '(1 slot reserved for black frame)' : ''}. ` +
        `${truncatedCount} phase(s) will be dropped. ` +
        `Consider using --layout=auto to automatically select a larger grid if needed.`,
        {
            context: 'validatePhaseCapacity',
            phaseCount,
            maxPhases,
            layout,
            layoutOption,
            truncatedCount,
            prependBlackFrame
        }
    );
}

/**
 * Get grid dimensions for a given layout
 * 
 * @param layout - Grid layout type
 * @returns Object with columns and rows
 */
export function getGridDimensions(layout: GridLayout): { columns: number; rows: number } {
    return GRID_DIMENSIONS[layout];
}

/**
 * Get grid image resolution for a given aspect ratio
 * Uses grid-specific configuration (optimized for Sora video input)
 * Automatically adjusts to meet model's minimum pixel requirement if needed
 * 
 * @param aspectRatio - Aspect ratio string (e.g., "16:9")
 * @param modelName - Optional model name to check minimum pixel requirements
 * @returns Resolution string (e.g., "1280x720" or adjusted resolution)
 */
export function getGridResolution(aspectRatio: string, modelName?: string): string {
    const gridConfig = getGridConfig();
    const resolutionMap = gridConfig.resolution_map || {};
    let targetResolution = resolutionMap[aspectRatio] || gridConfig.default_resolution;

    // Adapt resolution for model requirements if model name is provided
    if (modelName) {
        targetResolution = adaptResolutionForModel(targetResolution, modelName);
    }

    return targetResolution;
}

/**
 * Generate timeline grid image directly from Phase descriptions
 * Uses image generation model (e.g., nano banana) to create a single grid image
 */
export async function generateTimelineGridDirectly(
    phases: ShotTimelinePhase[],
    options: TimelineGridOptions = {}
): Promise<ImageGenerationResult & { referenceImages?: Array<{ data: string; mimeType: string; label: ReferenceImageLabel }> }> {
    // Validate phases array is not empty
    if (!phases || phases.length === 0) {
        throw new Error('Cannot generate grid: phases array is empty. At least one phase is required.');
    }

    const {
        layout: layoutOption,
        styleContext,
        characterDescription,
        startFrameImageUrl,
        startFrameDescription,
        referenceImages,
        imageGenModel,
        dryRun = false,
        prependBlackFrame = false,
    } = options;

    // Determine grid layout and validate phase capacity
    const layout = determineLayout(layoutOption, phases.length, prependBlackFrame);
    const { columns, rows } = getGridDimensions(layout);
    const gridCount = columns * rows;
    const maxPhases = prependBlackFrame ? gridCount - 1 : gridCount;

    logger.info('[generateTimelineGridDirectly] Layout decision', {
        inputPhases: phases.length,
        prependBlackFrame,
        totalSlotsNeeded: phases.length + (prependBlackFrame ? 1 : 0),
        selectedLayout: layout,
        gridCapacity: gridCount,
        maxPhases
    });

    // Validate and warn if phases will be truncated
    validatePhaseCapacity(phases.length, maxPhases, layout, layoutOption, prependBlackFrame);

    const processPhases = phases.slice(0, maxPhases);

    // Build grid prompt
    const prompt = await buildGridPrompt(
        processPhases,
        layout,
        styleContext,
        characterDescription,
        prependBlackFrame,
        startFrameDescription
    );

    // Prepare reference images (required for visual consistency) - converts URLs to base64
    const allReferenceImages = await prepareReferenceImages(startFrameImageUrl, referenceImages);

    // DRY RUN: Return early
    if (dryRun) {
        return {
            imageData: '',
            mimeType: 'image/png',
            prompt,
            referenceImages: allReferenceImages,
        };
    }

    // Call image generation model
    // If imageGenModel is provided, use it; otherwise get the effective model for 'image_generation'
    const targetModel = getModelOrDefault(imageGenModel, 'image_generation');

    // Get grid-specific resolution (optimized for Sora input, default 1280x720)
    // Automatically adjusted to meet model's minimum pixel requirement if needed
    const aspectRatio = options.aspectRatio || DEFAULT_ASPECT_RATIO;
    const gridResolution = getGridResolution(aspectRatio, targetModel);

    const result = await unifiedAI.models.generateImage({
        prompt,
        referenceImages: allReferenceImages.length > 0 ? allReferenceImages : undefined,
        usageContext: 'panel', // Shot timeline grid is panel-level reference
        aspectRatio: aspectRatio,
        size: gridResolution,  // Use grid configuration resolution (optimized for Sora)
        modelOverride: targetModel
    });

    return {
        imageData: result.imageData,
        mimeType: result.mimeType,
        prompt,
        referenceImages: allReferenceImages
    };
}

/**
 * Prepare reference images for grid generation
 * Priority: start frame > character > scene > item
 * Converts image URLs to base64 data for provider compatibility
 * 
 * @param startFrameImageUrl - Start frame image URL
 * @param referenceImages - Additional reference images (characters, scenes, items)
 * @returns Array of reference images sorted by priority with base64 data
 */
async function prepareReferenceImages(
    startFrameImageUrl?: string,
    referenceImages?: Array<{ data: string; mimeType: string; label: ReferenceImageLabel }>
): Promise<Array<{ data: string; mimeType: string; label: ReferenceImageLabel }>> {
    const allReferenceImages: Array<{ data: string; mimeType: string; label: ReferenceImageLabel }> = [];

    // 1. Start Frame (required, as primary visual reference) - Convert URL to base64
    if (startFrameImageUrl) {
        const startFrameData = await loadImageAsBase64(startFrameImageUrl);
        if (startFrameData) {
            allReferenceImages.push({
                data: startFrameData,
                mimeType: 'image/png',
                label: 'start_frame' as ReferenceImageLabel
            });
        } else {
            logger.warn(
                '[generateTimelineGridDirectly] Failed to load start frame image',
                {
                    context: 'prepareReferenceImages',
                    url: startFrameImageUrl,
                    hasReferenceImages: !!referenceImages && referenceImages.length > 0
                }
            );
        }
    } else {
        logger.warn(
            '[generateTimelineGridDirectly] Missing startFrameImageUrl, visual consistency may be affected',
            {
                context: 'prepareReferenceImages',
                hasReferenceImages: !!referenceImages && referenceImages.length > 0
            }
        );
    }

    // 2. Other reference images (characters, scene, items) - Convert URLs to base64
    if (referenceImages && referenceImages.length > 0) {
        // Sort by priority: character > scene > item
        const sortedRefs = [...referenceImages].sort((a, b) => {
            const aType = (a.label?.split(':')[0]?.toLowerCase() || 'other') as ReferenceImageLabelType;
            const bType = (b.label?.split(':')[0]?.toLowerCase() || 'other') as ReferenceImageLabelType;
            const aPriority = REFERENCE_IMAGE_PRIORITY[aType] ?? DEFAULT_REFERENCE_PRIORITY;
            const bPriority = REFERENCE_IMAGE_PRIORITY[bType] ?? DEFAULT_REFERENCE_PRIORITY;
            return aPriority - bPriority;
        });

        // Convert URLs to base64
        for (const ref of sortedRefs) {
            // Check if data is already base64 or needs conversion
            const isBase64 = ref.data.startsWith('data:') || ref.data.match(/^[A-Za-z0-9+/]+={0,2}$/);
            if (isBase64) {
                allReferenceImages.push(ref);
            } else {
                const imageData = await loadImageAsBase64(ref.data);
                if (imageData) {
                    allReferenceImages.push({
                        ...ref,
                        data: imageData
                    });
                } else {
                    logger.warn(
                        '[generateTimelineGridDirectly] Failed to load reference image',
                        {
                            context: 'prepareReferenceImages',
                            url: ref.data,
                            label: ref.label
                        }
                    );
                }
            }
        }
    } else {
        logger.warn(
            '[generateTimelineGridDirectly] Missing referenceImages, character/scene/item consistency may be affected',
            {
                context: 'prepareReferenceImages',
                hasStartFrame: !!startFrameImageUrl
            }
        );
    }

    return allReferenceImages;
}

// =============================================================================
// Grid Prompt Building
// =============================================================================

/**
 * Build grid prompt from Phase descriptions
 * Reference: docs/sora/动作序列6宫格图.prompt
 */
async function buildGridPrompt(
    phases: ShotTimelinePhase[],
    layout: GridLayout,
    styleContext?: StyleContext,
    characterDescription?: string,
    prependBlackFrame?: boolean,
    startFrameDescription?: string | null
): Promise<string> {
    const { columns, rows } = getGridDimensions(layout);
    const gridCount = columns * rows;
    const gridConfig = getGridTemplatesConfig();

    // Default prependBlackFrame to false if undefined
    const shouldPrependBlackFrame = prependBlackFrame ?? false;

    // Build grid labels and metadata
    const gridLabels = buildGridLabels(gridCount, shouldPrependBlackFrame);
    const labelRange = buildLabelRange(gridCount, shouldPrependBlackFrame);
    const exampleLabels = buildExampleLabels(gridCount, shouldPrependBlackFrame);

    // Build phase descriptions
    const phaseDescriptions = buildPhaseDescriptions(phases, gridLabels, shouldPrependBlackFrame);

    // Build optional components
    const blackFrameDescription = shouldPrependBlackFrame
        ? `${gridConfig.blackFrameDescription}\n`
        : '';

    const startFrameContext = startFrameDescription && startFrameDescription.trim()
        ? `START FRAME CONTEXT:\n首帧画面（C01 对应初始状态）：${startFrameDescription.trim()}\n\n`
        : '';

    const [styleDesc, charDesc] = await Promise.all([
        buildStyleDescription(styleContext, gridConfig.defaultStyle),
        buildCharacterDescription(characterDescription)
    ]);

    const layoutSemantic = gridConfig.layoutSemantics[layout];
    const blackFrameNote = shouldPrependBlackFrame ? gridConfig.blackFrameNote : '';

    // Build prompt from template with variable substitution
    const prompt = substituteTemplateVariables(
        gridConfig.template,
        {
            columns,
            rows,
            gridCount,
            labelRange,
            exampleLabels,
            layoutSemantic,
            styleDesc,
            charDesc,
            blackFrameNote,
            blackFrameDescription,
            phaseDescriptions,
            startFrameContext
        }
    );

    return cleanPromptWhitespace(prompt);
}

/**
 * Build grid labels array
 * When prependBlackFrame is true, start from C00; otherwise start from C01
 */
function buildGridLabels(gridCount: number, prependBlackFrame: boolean): string[] {
    const startIndex = prependBlackFrame ? 0 : 1;
    return Array.from({ length: gridCount }, (_, i) =>
        `C${String(startIndex + i).padStart(2, '0')}`
    );
}

/**
 * Build label range string for prompt
 */
function buildLabelRange(gridCount: number, prependBlackFrame: boolean): string {
    if (prependBlackFrame) {
        return `C00到C${String(gridCount - 1).padStart(2, '0')}`;
    }
    return `C01到C${String(gridCount).padStart(2, '0')}`;
}

/**
 * Build example labels string for prompt
 */
function buildExampleLabels(gridCount: number, prependBlackFrame: boolean): string {
    if (prependBlackFrame) {
        return `C00, C01, ..., C${String(gridCount - 1).padStart(2, '0')}`;
    }
    return `C01, C02, ..., C${String(gridCount).padStart(2, '0')}`;
}

/**
 * Build phase descriptions with grid labels
 */
function buildPhaseDescriptions(
    phases: ShotTimelinePhase[],
    gridLabels: string[],
    prependBlackFrame: boolean
): string {
    return phases.map((phase, index) => {
        // When prependBlackFrame is true: gridLabels[0] = C00 (black frame), 
        //   gridLabels[1] = C01 (first phase), so phases use gridLabels[index + 1]
        // When prependBlackFrame is false: gridLabels[0] = C01 (first phase),
        //   so phases use gridLabels[index]
        const gridLabelIndex = prependBlackFrame ? index + 1 : index;
        const gridLabel = gridLabels[gridLabelIndex];
        const timeRange = `${phase.startTime.toFixed(1)}-${phase.endTime.toFixed(1)}秒`;
        const description = buildPhaseDescription(phase);

        return `${gridLabel} | ${timeRange} | ${description}`;
    }).join('\n');
}

/**
 * Build description text for a single phase
 */
function buildPhaseDescription(phase: ShotTimelinePhase): string {
    const parts: string[] = [];

    if (phase.sceneDescription) {
        parts.push(`视觉状态：${phase.sceneDescription}。`);
    }
    if (phase.action) {
        parts.push(`动作：${phase.action}。`);
    }
    if (phase.dialogue) {
        parts.push(`对白：${phase.dialogue}。`);
    }
    if (phase.narration) {
        parts.push(`旁白：${phase.narration}。`);
    }
    if (phase.cameraInfo) {
        parts.push(`镜头：${phase.cameraInfo}。`);
    }

    return parts.join('');
}

/**
 * Build style description from style context or use default
 */
async function buildStyleDescription(
    styleContext: StyleContext | undefined,
    defaultStyle: string
): Promise<string> {
    if (!styleContext) {
        return defaultStyle;
    }

    const style = await composeStylePrompt(styleContext);
    return `风格：${style.positive}。避免：${style.negative}。`;
}

/**
 * Build character description with sanitization
 */
async function buildCharacterDescription(characterDescription?: string): Promise<string> {
    if (!characterDescription) {
        return '';
    }

    const safeCharDesc = await sanitizeGenerationText(characterDescription);
    return `角色描述：${safeCharDesc}。人物要严格根据角色描述输出，保持一致性。`;
}

/**
 * Template variable substitution interface
 */
interface TemplateVariables {
    columns: number;
    rows: number;
    gridCount: number;
    labelRange: string;
    exampleLabels: string;
    layoutSemantic: string;
    styleDesc: string;
    charDesc: string;
    blackFrameNote: string;
    blackFrameDescription: string;
    phaseDescriptions: string;
    startFrameContext: string;
}

/**
 * Substitute template variables in prompt template
 */
function substituteTemplateVariables(template: string, variables: TemplateVariables): string {
    return template
        .replace(/{columns}/g, String(variables.columns))
        .replace(/{rows}/g, String(variables.rows))
        .replace(/{gridCount}/g, String(variables.gridCount))
        .replace(/{labelRange}/g, variables.labelRange)
        .replace(/{exampleLabels}/g, variables.exampleLabels)
        .replace(/{layoutSemantic}/g, variables.layoutSemantic)
        .replace(/{style}/g, variables.styleDesc)
        .replace(/{characterDescription}/g, variables.charDesc)
        .replace(/{blackFrameNote}/g, variables.blackFrameNote)
        .replace(/{blackFrameDescription}/g, variables.blackFrameDescription)
        .replace(/{phaseDescriptions}/g, variables.phaseDescriptions)
        .replace(/{startFrameContext}/g, variables.startFrameContext);
}

/**
 * Clean up empty lines that might result from empty optional fields
 * Removes lines that contain only whitespace (but preserves intentional blank lines)
 */
function cleanPromptWhitespace(prompt: string): string {
    return prompt.replace(/^[ \t]+$/gm, '');
}
