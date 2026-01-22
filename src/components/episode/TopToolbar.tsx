"use client";

import { ToolbarStats, ToolbarActions, ModelSelectors } from "@/components/episode/toolbar";
import type { Episode, Panel, BatchProgress } from "@/types/episode";
import type { ExportFormat } from "@/lib/config/constants";
import { Square, CheckSquare, LayoutGrid, List, Grid3x3 } from "lucide-react";
import { getSingleClipModeFromEpisode } from "@/lib/video/utils/videoConfigUtils";
import { Button } from "@/components/ui/Button";

interface TopToolbarProps {
    episode: Episode | null;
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
    onSmartVideoAdjust: (scope?: "all" | "video" | "audio") => void;
    perceptionCompressionEnabled: boolean;
    onPerceptionCompressionChange: (enabled: boolean) => void;
    onOpenPlan: () => void;
    onDeleteSelected: () => void;
    onExport: (format: ExportFormat, options?: { panelIds?: string[] }) => Promise<void>;

    // Model Changes
    onVideoModelChange: (model: string) => Promise<void>;
    onImageModelChange: (model: string) => Promise<void>;
    onBatchEnhanceDetails: () => void;

    // View Mode
    viewMode: "focus" | "list" | "card";
    onViewModeChange: (mode: "focus" | "list" | "card") => void;
}

export function TopToolbar({
    episode,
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
    perceptionCompressionEnabled,
    onPerceptionCompressionChange,
    onOpenPlan,
    onDeleteSelected,
    onExport,
    onVideoModelChange,
    onImageModelChange,
    onBatchEnhanceDetails,
    viewMode,
    onViewModeChange,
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
                        episode={episode}
                        panels={panels}
                        generatedCount={generatedCount}
                        panelsWithAudio={panelsWithAudio}
                        panelsWithSfx={panelsWithSfx}
                        panelsWithVideo={panelsWithVideo}
                    />

                    {/* View Mode Toggle */}
                    <div className="flex items-center border rounded-md p-0.5 bg-muted/20">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onViewModeChange("focus")}
                            className={`h-7 px-2.5 rounded-sm ${viewMode === "focus" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:bg-transparent"}`}
                            title="专注视图"
                        >
                            <LayoutGrid className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onViewModeChange("list")}
                            className={`h-7 px-2.5 rounded-sm ${viewMode === "list" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:bg-transparent"}`}
                            title="列表视图"
                        >
                            <List className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onViewModeChange("card")}
                            className={`h-7 px-2.5 rounded-sm ${viewMode === "card" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:bg-transparent"}`}
                            title="卡片视图"
                        >
                            <Grid3x3 className="h-4 w-4" />
                        </Button>
                    </div>

                    <div className="h-6 w-px bg-border/50 mx-1" />

                    {/* Model Selectors */}
                    <ModelSelectors
                        episode={episode}
                        onVideoModelChange={onVideoModelChange}
                        onImageModelChange={onImageModelChange}
                    />

                    {/* Single Clip Mode Indicator */}
                    {episode && (
                        <div className="flex items-center gap-1.5 px-2 py-1 rounded text-xs border bg-background">
                            {getSingleClipModeFromEpisode(episode) ? (
                                <>
                                    <CheckSquare className="h-3 w-3 text-primary" />
                                    <span className="text-primary font-medium whitespace-nowrap">单片段模式</span>
                                </>
                            ) : (
                                <>
                                    <Square className="h-3 w-3 text-muted-foreground" />
                                    <span className="text-muted-foreground whitespace-nowrap">分段拼接模式</span>
                                </>
                            )}
                        </div>
                    )}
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
                        perceptionCompressionEnabled={perceptionCompressionEnabled}
                        onPerceptionCompressionChange={onPerceptionCompressionChange}
                        onOpenPlan={onOpenPlan}
                        onRetryRejected={onRetryRejected}
                        onDeleteSelected={onDeleteSelected}
                        onExport={onExport}
                        onBatchEnhanceDetails={onBatchEnhanceDetails}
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
