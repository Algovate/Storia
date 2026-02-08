import { useMemo } from "react";
import { isSpeakableText } from "@/lib/tts/utils";
import type { Panel, BatchProgress } from "@/types/episode";

// =============================================================================
// Types
// =============================================================================

export type ButtonAction = 'generate' | 'director' | 'batch' | 'retry' | 'delete' | 'export';

export interface ButtonState {
    disabled: boolean;
    reason?: string;
    loading?: boolean;
}

export interface UseButtonStatesProps {
    // Status flags
    isGenerating: boolean;
    currentGeneratingPanelOrder: number | null;
    isAnalyzingVideo: boolean;
    isExporting: boolean;
    isBatchOperating: boolean;
    batchProgress: BatchProgress;

    // Batch mode
    isBatchMode: boolean;
    selectedPanelIds: Set<string>;
    panels: Panel[];

    // Panel counts
    panelsCount: number;
    hasRejectedPanels: boolean;
}

export interface ButtonStates {
    generate: ButtonState;
    director: ButtonState;
    batch: ButtonState;
    retry: ButtonState;
    delete: ButtonState;
    export: ButtonState;
}

// =============================================================================
// Hook
// =============================================================================

export function useButtonStates({
    isGenerating,
    currentGeneratingPanelOrder,
    isAnalyzingVideo,
    isExporting,
    isBatchOperating,
    batchProgress,
    isBatchMode,
    selectedPanelIds,
    panels,
    panelsCount,
    hasRejectedPanels,
}: UseButtonStatesProps): ButtonStates {

    // Memoize selected panels to avoid recalculating on every render
    const selectedPanels = useMemo(() =>
        panels.filter(p => selectedPanelIds.has(p.id)),
        [panels, selectedPanelIds]
    );

    // Memoize prerequisite checks
    const hasImages = useMemo(() =>
        selectedPanels.some(p => p.imageUrl),
        [selectedPanels]
    );
    const hasSpeakableText = useMemo(() =>
        selectedPanels.some(p => isSpeakableText(p.dialogue || p.narration)),
        [selectedPanels]
    );

    // Compute all button states
    return useMemo(() => {
        // Global blocking conditions
        const globalReason = (() => {
            if (isGenerating) {
                return `图片生成中...${currentGeneratingPanelOrder ? ` (#${currentGeneratingPanelOrder})` : ''}`;
            }
            if (isExporting) return "正在导出项目...";
            if (isBatchOperating) {
                return `批量${batchProgress.type}中 (${batchProgress.current}/${batchProgress.total})`;
            }
            return undefined;
        })();

        const batchSelectionRequired = isBatchMode && selectedPanelIds.size === 0;

        // Generate button
        const generate: ButtonState = (() => {
            if (globalReason) return { disabled: true, reason: globalReason, loading: isGenerating };
            if (batchSelectionRequired) return { disabled: true, reason: "批量模式：请先选择分镜" };
            return { disabled: false };
        })();

        // Director button
        const director: ButtonState = (() => {
            if (globalReason) return { disabled: true, reason: globalReason };
            if (batchSelectionRequired) return { disabled: true, reason: "批量模式：请先选择分镜" };
            if (isAnalyzingVideo) return { disabled: true, reason: "正在智能分析...", loading: true };
            return { disabled: false };
        })();

        // Batch operations (audio/video/sfx)
        const batch: ButtonState = (() => {
            if (globalReason) return { disabled: true, reason: globalReason };
            if (batchSelectionRequired) return { disabled: true, reason: "批量模式：请先选择分镜" };
            // Check prerequisites for batch operations
            const hasBatchPrerequisite = hasImages || hasSpeakableText;
            if (isBatchMode && selectedPanelIds.size > 0 && !hasBatchPrerequisite) {
                return { disabled: true, reason: "所选分镜均无图片且无可朗读文本" };
            }
            return { disabled: false };
        })();

        // Retry button
        const retry: ButtonState = (() => {
            if (globalReason) return { disabled: true, reason: globalReason };
            if (!hasRejectedPanels) return { disabled: true, reason: "没有失败的分镜" };
            return { disabled: false };
        })();

        // Delete button
        const deleteState: ButtonState = (() => {
            if (globalReason) return { disabled: true, reason: globalReason };
            if (!isBatchMode || selectedPanelIds.size === 0) {
                return { disabled: true, reason: "请先选择要删除的分镜" };
            }
            return { disabled: false };
        })();

        // Export button
        const exportState: ButtonState = (() => {
            if (panelsCount === 0) return { disabled: true, reason: "暂无可导出内容" };
            if (isExporting) return { disabled: true, reason: "正在导出项目...", loading: true };
            return { disabled: false };
        })();

        return {
            generate,
            director,
            batch,
            retry,
            delete: deleteState,
            export: exportState,
        };
    }, [
        isGenerating,
        currentGeneratingPanelOrder,
        isExporting,
        isBatchOperating,
        batchProgress,
        isBatchMode,
        selectedPanelIds.size,
        hasImages,
        hasSpeakableText,
        isAnalyzingVideo,
        hasRejectedPanels,
        panelsCount,
    ]);
}
