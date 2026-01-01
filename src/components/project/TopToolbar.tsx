
"use client";

import { ToolbarStats, ToolbarActions } from "@/components/project/toolbar";
import type { Project, Panel, BatchProgress } from "@/types/project";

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
    handleBatchGenerate: (type: 'image' | 'audio' | 'video' | 'sfx', mode: 'fill' | 'force') => void;
    onSmartVideoAdjust: () => void;
    onDeleteSelected: () => void;
    onExport: (format: 'video-full' | 'capcut') => Promise<void>;
    taskQueueHref?: string;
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
    onDeleteSelected,
    onExport,
    taskQueueHref,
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
                <ToolbarStats
                    project={project}
                    panels={panels}
                    generatedCount={generatedCount}
                    panelsWithAudio={panelsWithAudio}
                    panelsWithSfx={panelsWithSfx}
                    panelsWithVideo={panelsWithVideo}
                />

                {/* RIGHT: Actions Toolbar */}
                <div className="flex items-center gap-3">
                    {taskQueueHref && (
                        <a
                            href={taskQueueHref}
                            className="hidden md:flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                        >
                            <span className="h-1.5 w-1.5 rounded-full bg-primary/70" />
                            任务队列
                        </a>
                    )}
                    <ToolbarActions
                        project={project}
                        panelsCount={panels.length}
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
