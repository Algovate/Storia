"use client";

import { ToolbarStats, ToolbarActions } from "@/components/episode/toolbar";
import type { Episode, Panel, BatchProgress } from "@/types/episode";
import type { ExportFormat } from "@/lib/config/constants";
import type { VideoExportMode } from "@/components/episode/toolbar/VideoAssetsExportModal";
import { Square, CheckSquare, Scan, List, Grid3x3, ChevronLeft, FileText } from "lucide-react";
import { getGenerationEngineFromEpisode } from "@/lib/video/utils/videoConfigUtils";
import { Button } from "@/components/ui/Button";
import Link from "next/link";

interface TopToolbarProps {
    episode: Episode | null;
    panels: Panel[];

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
    handleBatchGenerate: (type: 'image' | 'audio' | 'video', mode: 'fill' | 'force') => void;
    onSmartVideoAdjust: (scope?: "all" | "video" | "audio") => void;
    perceptionCompressionEnabled: boolean;
    onPerceptionCompressionChange: (enabled: boolean) => void;
    onDeleteSelected: () => void;
    onMergeSelected: () => void;
    onExport: (format: ExportFormat, options?: { panelIds?: string[], mode?: VideoExportMode, jsonOnly?: boolean }) => Promise<void>;

    // View Mode
    viewMode: "focus" | "list" | "card";
    onViewModeChange: (mode: "focus" | "list" | "card") => void;
}

export function TopToolbar({
    episode,
    panels,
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
    onDeleteSelected,
    onMergeSelected,
    onExport,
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
        // Show progress based on generated and approved panels when generating individually
        if (isGenerating && panels.length > 0) {
            const generatedCount = panels.filter(p => p.imageUrl && p.status === "APPROVED").length;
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
                    <Link href={`/episodes/${episode?.id}/story`}>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 gap-1.5 text-muted-foreground hover:text-foreground pl-0 pr-2"
                        >
                            <ChevronLeft className="h-4 w-4" />
                            <FileText className="h-4 w-4" />
                            <span className="text-xs font-medium">剧本</span>
                        </Button>
                    </Link>
                    <div className="h-6 w-px bg-border/50 mx-1" />

                    <ToolbarStats
                        episode={episode}
                        panels={panels}
                    />

                    {/* View Mode Toggle */}
                    <div className="flex items-center border rounded-md p-0.5 bg-muted/20">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onViewModeChange("focus")}
                            className={`h-7 px-2.5 rounded-sm ${viewMode === "focus" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:bg-transparent"}`}
                            title="预览模式"
                        >
                            <Scan className="h-4 w-4" />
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

                    {/* Generation Engine Indicator */}
                    {episode && (
                        <div className="flex items-center gap-1.5 px-2 py-1 rounded text-xs border bg-background">
                            {getGenerationEngineFromEpisode(episode) === "native" ? (
                                <>
                                    <CheckSquare className="h-3 w-3 text-primary" />
                                    <span className="text-primary font-medium whitespace-nowrap">原生单段引擎</span>
                                </>
                            ) : (
                                <>
                                    <Square className="h-3 w-3 text-muted-foreground" />
                                    <span className="text-muted-foreground whitespace-nowrap">分段拼接引擎</span>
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
                        onRetryRejected={onRetryRejected}
                        onDeleteSelected={onDeleteSelected}
                        onMergeSelected={onMergeSelected}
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
