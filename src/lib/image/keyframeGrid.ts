/**
 * Keyframe Grid Generator
 * Generate timeline grid images directly from ShotTimelinePhase descriptions
 */

import type { ShotTimelinePhase } from "@/types/keyframes";
import type { StyleContext } from "@/lib/style/composer";
import { getEffectiveModel } from "@/lib/config/server";
import { unifiedAI } from "@/lib/ai/unifiedClient";
import { composeStylePrompt } from "@/lib/style/composer";
import { sanitizeGenerationText } from "@/lib/ai/generationSanitizer";

export type GridLayout = '4grid' | '6grid' | '9grid';
export type GridLayoutOption = GridLayout | 'auto';

export interface ImageGenerationResult {
    imageData: string; // Base64 data URI
    mimeType: string;
    prompt: string;
}

export interface TimelineGridOptions {
    layout?: GridLayoutOption;
    styleContext?: StyleContext;
    characterDescription?: string;
    startFrameImageUrl?: string;
    referenceImages?: Array<{ data: string; mimeType: string; label: string }>;
    imageGenModel?: string;
    aspectRatio?: string;
    dryRun?: boolean;
    prependBlackFrame?: boolean;
}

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
 * Generate timeline grid image directly from Phase descriptions
 * Uses image generation model (e.g., nano banana) to create a single grid image
 */
export async function generateTimelineGridDirectly(
    phases: ShotTimelinePhase[],
    options: TimelineGridOptions = {}
): Promise<ImageGenerationResult & { referenceImages?: Array<{ data: string; mimeType: string; label: string }> }> {
    const {
        layout: layoutOption,
        styleContext,
        characterDescription,
        startFrameImageUrl,
        referenceImages,
        imageGenModel,
        dryRun = false,
        prependBlackFrame = false,
    } = options;

    // Auto-determine layout if not specified or 'auto'
    // When prependBlackFrame is true, we need one extra slot for the black frame
    const totalSlotsNeeded = phases.length + (prependBlackFrame ? 1 : 0);
    const layout = layoutOption === 'auto' || !layoutOption
        ? determineGridLayout(totalSlotsNeeded)
        : layoutOption;

    // Determine grid dimensions
    let columns: number;
    let rows: number;

    if (layout === '4grid') {
        columns = 2;
        rows = 2; // 4宫格：2x2
    } else if (layout === '6grid') {
        columns = 3;
        rows = 2; // 6宫格：2x3
    } else {
        columns = 3;
        rows = 3; // 9宫格：3x3
    }

    const gridCount = columns * rows;

    // Limit phases to grid capacity
    // When prependBlackFrame is true, one slot is reserved for the black frame
    const maxPhases = prependBlackFrame ? gridCount - 1 : gridCount;
    
    // Validate and warn if phases will be truncated
    if (phases.length > maxPhases) {
        const truncatedCount = phases.length - maxPhases;
        const layoutInfo = layoutOption === 'auto' || !layoutOption 
            ? `auto-selected ${layout} layout` 
            : `explicit ${layout} layout`;
        
        console.warn(
            `[generateTimelineGridDirectly] Phase truncation warning: ` +
            `${phases.length} phase(s) provided, but only ${maxPhases} can fit in ${layoutInfo} ` +
            `${prependBlackFrame ? '(1 slot reserved for black frame)' : ''}. ` +
            `${truncatedCount} phase(s) will be dropped. ` +
            `Consider using --layout=auto to automatically select a larger grid if needed.`
        );
    }
    
    const processPhases = phases.slice(0, maxPhases);

    // Build grid prompt
    const prompt = await buildGridPrompt(
        processPhases,
        layout,
        styleContext,
        characterDescription,
        prependBlackFrame
    );

    // Prepare reference images (required for visual consistency)
    // Priority: start frame > character > scene > item
    const allReferenceImages: Array<{ data: string; mimeType: string; label: string }> = [];

    // 1. Start Frame (required, as primary visual reference)
    if (startFrameImageUrl) {
        allReferenceImages.push({
            data: startFrameImageUrl,
            mimeType: 'image/png',
            label: 'start_frame'
        });
    } else {
        console.warn('[generateTimelineGridDirectly] Missing startFrameImageUrl, visual consistency may be affected');
    }

    // 2. Other reference images (characters, scene, items, required)
    if (referenceImages && referenceImages.length > 0) {
        // Sort by priority: character > scene > item
        const sortedRefs = referenceImages.sort((a, b) => {
            const priority: Record<string, number> = { 'character': 1, 'scene': 2, 'item': 3, 'other': 4 };
            const aPriority = priority[a.label?.split(':')[0]?.toLowerCase() as keyof typeof priority] || 4;
            const bPriority = priority[b.label?.split(':')[0]?.toLowerCase() as keyof typeof priority] || 4;
            return aPriority - bPriority;
        });
        allReferenceImages.push(...sortedRefs);
    } else {
        console.warn('[generateTimelineGridDirectly] Missing referenceImages, character/scene/item consistency may be affected');
    }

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
    const targetModel = imageGenModel || getEffectiveModel('image_generation', 'image');

    const result = await unifiedAI.models.generateImage({
        prompt,
        referenceImages: allReferenceImages.length > 0 ? allReferenceImages : undefined,
        usageContext: 'panel', // Shot timeline grid is panel-level reference
        aspectRatio: options.aspectRatio || '16:9',
        modelOverride: targetModel
    });

    return {
        imageData: result.imageData,
        mimeType: result.mimeType,
        prompt
    };
}

/**
 * Build grid prompt from Phase descriptions
 * Reference: docs/sora/动作序列6宫格图.prompt
 */
async function buildGridPrompt(
    phases: ShotTimelinePhase[],
    layout: GridLayout,
    styleContext?: StyleContext,
    characterDescription?: string,
    prependBlackFrame?: boolean
): Promise<string> {
    // Determine grid dimensions
    let columns: number;
    let rows: number;
    let gridName: string;

    if (layout === '4grid') {
        columns = 2;
        rows = 2;
        gridName = '4宫格';
    } else if (layout === '6grid') {
        columns = 3;
        rows = 2;
        gridName = '6宫格';
    } else {
        columns = 3;
        rows = 3;
        gridName = '9宫格';
    }

    const gridCount = columns * rows;

    // Build grid labels
    // When prependBlackFrame is true, start from C00; otherwise start from C01
    const startIndex = prependBlackFrame ? 0 : 1;
    const gridLabels = Array.from({ length: gridCount }, (_, i) =>
        `C${String(startIndex + i).padStart(2, '0')}`
    );

    // Build label range string for prompt
    const labelRange = prependBlackFrame
        ? `C00到C${String(gridCount - 1).padStart(2, '0')}`
        : `C01到C${String(gridCount).padStart(2, '0')}`;

    // Build phase descriptions
    // When prependBlackFrame is true: gridLabels[0] = C00 (black frame), gridLabels[1] = C01 (first phase), ...
    //   So phases should use gridLabels[index + 1]
    // When prependBlackFrame is false: gridLabels[0] = C01 (first phase), gridLabels[1] = C02 (second phase), ...
    //   So phases should use gridLabels[index]
    const phaseDescriptions = phases.map((phase, index) => {
        const gridLabelIndex = prependBlackFrame ? index + 1 : index;
        const gridLabel = gridLabels[gridLabelIndex];
        const timeRange = `${phase.startTime.toFixed(1)}-${phase.endTime.toFixed(1)}秒`;

        // Build complete Phase description (scene, action, dialogue, narration)
        let desc = '';
        if (phase.sceneDescription) {
            desc += `画面描述：${phase.sceneDescription}。`;
        }
        if (phase.action) {
            desc += `动作：${phase.action}。`;
        }
        if (phase.dialogue) {
            desc += `对白：${phase.dialogue}。`;
        }
        if (phase.narration) {
            desc += `旁白：${phase.narration}。`;
        }
        if (phase.cameraInfo) {
            desc += `镜头：${phase.cameraInfo}。`;
        }

        // Format: label | time range | complete description
        return `${gridLabel} | ${timeRange} | ${desc}`;
    }).join('\n');

    // Prepend black frame description if enabled
    const blackFrameDescription = prependBlackFrame 
        ? `C00 | 0.00-0.00秒 | 画面描述：全黑画面，纯黑色，无任何内容。\n`
        : '';

    // Get style prompt
    const style = styleContext ? await composeStylePrompt(styleContext) : null;
    const safeCharDesc = characterDescription ? await sanitizeGenerationText(characterDescription) : '';

    // Build final prompt (reference: docs/sora/动作序列6宫格图.prompt)
    const blackFrameNote = prependBlackFrame 
        ? '\n重要提示：C00必须是全黑画面（纯黑色，无任何内容、文字或图案）。'
        : '';
    
    // Build example labels for prompt
    const exampleLabels = prependBlackFrame
        ? `C00, C01, ..., C${String(gridCount - 1).padStart(2, '0')}`
        : `C01, C02, ..., C${String(gridCount).padStart(2, '0')}`;
    
    const prompt = `你是一位专业的漫画分镜师，创建一个${columns}x${rows}网格（${gridCount}个）布局的${gridName}故事分镜图，宽高比是16:9，每张分镜图尺寸需要一样，请严格遵守以下的[通用规则]，并根据[分镜画面要求]依次把${labelRange}的图片生成在一张图上，共${gridCount}个画面，按顺序排列，不需要多余的分镜图。

[通用规则]
${style ? `风格：${style.positive}。避免：${style.negative}。` : '风格：干净利落的漫画风格，构图充满强烈的视觉冲击力。'}
${safeCharDesc ? `角色描述：${safeCharDesc}。人物要严格根据角色描述输出，保持一致性。` : ''}
每个分镜的左上角，标注分镜编号，格式为：${labelRange}（例如：${exampleLabels}）。
画面不需要出现任何文字，也不需要出现对白、旁白的文字描述。${blackFrameNote}

[分镜画面要求]
${blackFrameDescription}${phaseDescriptions}`;

    return prompt;
}
