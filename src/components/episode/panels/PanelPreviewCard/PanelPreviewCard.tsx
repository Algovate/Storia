"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ConfirmDialog } from "@/components/ui";

// Helper & Components
import { FloatingMediaToolbar } from '../FloatingMediaToolbar';
import { PanelScriptEditor } from '../PanelScriptEditor';
import { DryRunDialog } from "@/components/common/DryRunDialog";
import { resolvePanelAudioUrl } from "@/lib/panels/audioUtils";
import type { Panel } from "@/types/episode";

// New Hooks & Components
import { usePanelNavigation } from "./hooks/usePanelNavigation";
import { useDryRunLogic } from "./hooks/useDryRunLogic";
import { useFloatingToolbar } from "./hooks/useFloatingToolbar";
import { PanelVisualPreview } from "./components/PanelVisualPreview";
import { PanelEmptyState } from "./components/PanelEmptyState";

interface PanelPreviewCardProps {
    // Panel data
    panel: Panel | undefined;
    panelIndex: number;
    totalPanels: number;
    aspectRatio?: string;
    episodeVideoModel?: string;
    episodeImageModel?: string;

    // State
    isGenerating: boolean;
    regeneratingPanel: string | null;
    isVideoPlaying: boolean;
    generatingAudioPanel: string | null;
    generatingVideoPanel: string | null;
    selectedGenerationModel: string;

    // Handlers
    onPrevPanel: () => void;
    onNextPanel: () => void;
    onSetVideoPlaying: (playing: boolean) => void;

    onGenerateAudio: () => void;
    onGenerateVideo: (model: string) => void;
    onPlayAudio: () => void;

    // Panel actions
    onRegenerateImage?: () => void;
    isRegeneratingImage?: boolean;
    onDeletePanel?: () => Promise<void>;
    isDeletingPanel?: boolean;
    generationProgress?: number;
    onPanelChange?: (field: string, value: string, targetPanelId?: string) => void;
    onSavePanel?: (manual?: boolean) => Promise<void>;
    hasUnsavedChanges?: boolean;
    isSaving?: boolean;
    onExit?: () => void;
}

export function PanelPreviewCard({
    panel,
    panelIndex,
    totalPanels,
    aspectRatio,
    episodeVideoModel,
    episodeImageModel,
    isGenerating,
    regeneratingPanel,
    isVideoPlaying,
    generatingAudioPanel,
    generatingVideoPanel,
    selectedGenerationModel,
    generationProgress,
    onPanelChange,
    onSavePanel,
    hasUnsavedChanges = false,
    isSaving = false,
    onPrevPanel,
    onNextPanel,
    onSetVideoPlaying,
    onGenerateAudio,
    onGenerateVideo,
    onPlayAudio,
    onRegenerateImage,
    isRegeneratingImage = false,
    onDeletePanel,
    isDeletingPanel = false,
    onExit,

}: PanelPreviewCardProps) {
    const [isScriptEditorOpen, setIsScriptEditorOpen] = useState(false);

    // 1. Navigation Logic
    const { showDeleteDialog, setShowDeleteDialog } = usePanelNavigation({
        onPrevPanel,
        onNextPanel,
        onExit,
        onDeletePanel,
        isScriptEditorOpen
    });

    // 2. Dry Run Logic
    const {
        isDryRunOpen,
        setIsDryRunOpen,
        dryRunData,
        isDryRunLoading,
        handleDryRun,
        handleRealRun
    } = useDryRunLogic({
        panel,
        selectedGenerationModel
    });

    // 3. Floating Toolbar Logic
    const {
        containerRef,
        toolbarPos,
        isSummaryVisible,
        setIsSummaryVisible,
        handleToolbarPointerDown,
        handleToolbarPointerMove,
        handleToolbarPointerUp
    } = useFloatingToolbar();

    if (!panel) return null;

    // Derived values
    const resolvedAudioUrl = resolvePanelAudioUrl(panel);
    const displayImageUrl = panel.imageUrl;
    const hasDisplayImage = !!displayImageUrl;
    const normalizedAspectRatio = aspectRatio?.includes(":") ? aspectRatio.replace(":", "/") : aspectRatio;
    const previewAspectRatio = normalizedAspectRatio || "16/9";

    const scriptRows = [
        { label: "动作", value: panel.action },
        { label: "对白", value: panel.dialogue },
        { label: "旁白", value: panel.narration },
        { label: "情绪", value: panel.emotion },
        {
            label: "机位",
            value: [panel.cameraType, panel.cameraAngle].filter(Boolean).join(" / ") || null,
        },
    ].filter((row) => row.value && String(row.value).trim().length > 0);

    return (
        <div ref={containerRef} className="relative w-full h-full flex items-center justify-center">
            {hasDisplayImage ? (
                <>
                    <PanelVisualPreview
                        panel={panel}
                        displayImageUrl={displayImageUrl!}
                        previewAspectRatio={previewAspectRatio}
                        isVideoPlaying={isVideoPlaying}
                        onSetVideoPlaying={onSetVideoPlaying}
                        regeneratingPanel={regeneratingPanel}
                        episodeVideoModel={episodeVideoModel}
                        episodeImageModel={episodeImageModel}
                        isSummaryVisible={isSummaryVisible}
                        onToggleSummary={() => setIsSummaryVisible(!isSummaryVisible)}
                    />

                    {/* Navigation arrows */}
                    {totalPanels > 1 && (
                        <>
                            <button
                                onClick={onPrevPanel}
                                disabled={panelIndex === 0}
                                className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-background/10 backdrop-blur-md hover:bg-background/20 border border-white/10 text-foreground flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-all hover:scale-105 active:scale-95 z-40"
                            >
                                <ChevronLeft className="h-6 w-6" />
                            </button>
                            <button
                                onClick={onNextPanel}
                                disabled={panelIndex === totalPanels - 1}
                                className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-background/10 backdrop-blur-md hover:bg-background/20 border border-white/10 text-foreground flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-all hover:scale-105 active:scale-95 z-40"
                            >
                                <ChevronRight className="h-6 w-6" />
                            </button>
                        </>
                    )}

                    {/* Floating Media Toolbar */}
                    <FloatingMediaToolbar
                        panel={panel}
                        toolbarPos={toolbarPos}
                        onPointerDown={handleToolbarPointerDown}
                        onPointerMove={handleToolbarPointerMove}
                        onPointerUp={handleToolbarPointerUp}

                        onRegenerateImage={onRegenerateImage}
                        isRegeneratingImage={isRegeneratingImage}

                        resolvedAudioUrl={resolvedAudioUrl}
                        generatingAudioPanel={generatingAudioPanel}
                        onGenerateAudio={onGenerateAudio}

                        onSetVideoPlaying={onSetVideoPlaying}
                        generatingVideoPanel={generatingVideoPanel}
                        generationProgress={generationProgress}
                        selectedGenerationModel={selectedGenerationModel}
                        onGenerateVideo={onGenerateVideo}
                        isGenerating={isGenerating}

                        onDeletePanel={onDeletePanel}
                        isDeletingPanel={isDeletingPanel}
                        setShowDeleteDialog={setShowDeleteDialog}

                        isSummaryVisible={isSummaryVisible}
                        onToggleSummary={() => setIsSummaryVisible((prev) => !prev)}

                        handleDryRun={handleDryRun}
                        onOpenScriptEditor={() => setIsScriptEditorOpen(true)}
                    />
                </>
            ) : (
                <PanelEmptyState
                    isGenerating={isGenerating}
                    regeneratingPanelId={regeneratingPanel}
                    panelId={panel.id}
                    onRegenerateImage={onRegenerateImage}
                    isRegeneratingImage={isRegeneratingImage}
                    onDryRun={handleDryRun}
                    scriptRows={scriptRows}
                    isSummaryVisible={isSummaryVisible}
                    onToggleSummary={() => setIsSummaryVisible(!isSummaryVisible)}
                />
            )}

            {/* Delete confirmation dialog */}
            {onDeletePanel && (
                <ConfirmDialog
                    open={showDeleteDialog}
                    onClose={() => setShowDeleteDialog(false)}
                    onConfirm={async () => {
                        await onDeletePanel();
                        setShowDeleteDialog(false);
                    }}
                    title="删除分镜"
                    message={`确定要删除分镜 #${panel.order + 1} 吗？此操作无法撤销。`}
                    confirmText="删除"
                    cancelText="取消"
                    variant="destructive"
                    isLoading={isDeletingPanel}
                />
            )}

            <PanelScriptEditor
                isOpen={isScriptEditorOpen}
                onOpenChange={setIsScriptEditorOpen}
                panel={panel}
                onPanelChange={onPanelChange}
                onSavePanel={onSavePanel}
                hasUnsavedChanges={hasUnsavedChanges}
                isSaving={isSaving}
            />

            <DryRunDialog
                open={isDryRunOpen}
                onOpenChange={setIsDryRunOpen}
                data={dryRunData}
                isLoading={isDryRunLoading}
                onRun={handleRealRun}
            />
        </div>
    );
}
