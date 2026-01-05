
"use client";

import { ToolbarStats, ToolbarActions, ModelSelectors } from "@/components/project/toolbar";
import type { Project, Panel, BatchProgress } from "@/types/project";
import type { ExportFormat } from "@/lib/constants";

interface TopToolbarProps {
    project: Project | null;
    panels: Panel[];
    generatedCount: number;
    panelsWithAudio: number;
    panelsWithSfx: number;
    panelsWithVideo: number;

    // Status
    isGenerating: boolean;
    currentGeneratingPanelOrder: number | null;
    isBatchOperating: boolean;
    batchProgress: BatchProgress;
    isAnalyzingVideo: boolean;
    isExporting: boolean;

    // Batch Mode
    isBatchMode: boolean;
    selectedPanelIds: Set<string>;
    onToggleBatchMode: () => void;
    onSelectAll: () => void;

    // Actions
    onRetryRejected: () => void;
    handleBatchGenerate: (type: 'image' | 'audio' | 'video' | 'sfx' | 'endframe', mode: 'fill' | 'force') => void;
    onSmartVideoAdjust: (scope?: "all" | "video" | "audio") => void;
    onOpenPlan: () => void;
    onDeleteSelected: () => void;
    onExport: (format: ExportFormat) => Promise<void>;

    // Model Changes
    onVideoModelChange: (model: string) => Promise<void>;
    onImageModelChange: (model: string) => Promise<void>;
}

export function TopToolbar({
    project,
    panels,
    generatedCount,
    panelsWithAudio,
    panelsWithSfx,
    panelsWithVideo,
    isGenerating,
    currentGeneratingPanelOrder,
    isBatchOperating,
    batchProgress,
    isAnalyzingVideo,
    isExporting,
    isBatchMode,
    selectedPanelIds,
    onToggleBatchMode,
    onSelectAll,
    onRetryRejected,
    handleBatchGenerate,
    onSmartVideoAdjust,
    onOpenPlan,
    onDeleteSelected,
    onExport,
    onVideoModelChange,
    onImageModelChange,
}: TopToolbarProps) {
    const rejectedPanelsCount = panels.filter(p => p.status === "REJECTED").length;
    const hasRejectedPanels = rejectedPanelsCount > 0;

    // Helper to determine progress width
    const getProgressWidth = () => {
        if (isBatchOperating && batchProgress.total > 0) {
            return (batchProgress.current / batchProgress.total) * 100;
        }
        if (panels.length > 0) {
            return (generatedCount / panels.length) * 100;
        }
        return 0;
    };

    const progress = getProgressWidth();

    return (
        <div className="relative border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 shrink-0 z-50 shadow-sm">
            <div className="flex items-center justify-between px-4 py-2 gap-4 h-14">
                {/* LEFT: Identity & Status */}
                <div className="flex items-center gap-3">
                    <ToolbarStats
                        project={project}
                        panels={panels}
                        generatedCount={generatedCount}
                        panelsWithAudio={panelsWithAudio}
                        panelsWithSfx={panelsWithSfx}
                        panelsWithVideo={panelsWithVideo}
                    />

                    {/* Model Selectors */}
                    <ModelSelectors
                        project={project}
                        onVideoModelChange={onVideoModelChange}
                        onImageModelChange={onImageModelChange}
                    />
                </div>

                {/* RIGHT: Actions Toolbar */}
                <div className="flex items-center gap-3">
                    <ToolbarActions
                        panelsCount={panels.length}
                        panels={panels}
                        isGenerating={isGenerating}
                        currentGeneratingPanelOrder={currentGeneratingPanelOrder}
                        isAnalyzingVideo={isAnalyzingVideo}
                        isExporting={isExporting}
                        hasRejectedPanels={hasRejectedPanels}
                        rejectedPanelsCount={rejectedPanelsCount}
                        isBatchMode={isBatchMode}
                        selectedPanelIds={selectedPanelIds}
                        isBatchOperating={isBatchOperating}
                        batchProgress={batchProgress}
                        onToggleBatchMode={onToggleBatchMode}
                        onSelectAll={onSelectAll}
                        handleBatchGenerate={handleBatchGenerate}
                        onSmartVideoAdjust={onSmartVideoAdjust}
                        onOpenPlan={onOpenPlan}
                        onRetryRejected={onRetryRejected}
                        onDeleteSelected={onDeleteSelected}
                        onExport={onExport}
                    />
                </div>
            </div>

            {/* Seamless Progress Line */}
            {
                (isGenerating || isBatchOperating) && (
                    <div className="absolute bottom-0 left-0 w-full h-[2px] bg-muted overflow-hidden">
                        <div
                            className="h-full bg-primary/80 transition-all duration-300 ease-out shadow-[0_0_8px_rgba(var(--primary),0.5)]"
                            style={{ width: `${progress}% ` }}
                        />
                    </div>
                )
            }
        </div >
    );
}
