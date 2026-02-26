"use client";

import { useState } from "react";
import { History } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";
import { ReferenceFrameCard } from "./ReferenceFrameCard";
import { Switch } from "@/components/ui/switch";
import { ArtifactHistoryDialog } from "@/components/artifacts";
import { useLinkedEndFrame } from "./useLinkedEndFrame";
import { useFrameActions } from "./useFrameActions";
import { useReferenceFrames } from "./useReferenceFrames";
import { useEndFrameData } from "./useEndFrameData";
import { PanelModelSelector } from "../PanelModelSelector";
import { usePanelModelUpdate } from "@/hooks/usePanelModelUpdate";

interface IsolatedReferenceFrameProps {
    frameType: 'start' | 'end' | 'grid';
    panel: Panel;
    episodeId: string;
    videoModel?: string | null;
    modelCapabilities?: VideoModelCapabilities | null;
    onStartFrameChange?: (url: string | null) => void;
    onOpenImageLightbox?: (url: string, title: string) => void;
    shotTimelineGridImage?: string | null;
    onGenerateShotTimelineGrid?: (options?: {
        saveToPanel?: boolean;
        regeneratePlan?: boolean;
        prependBlackFrame?: boolean;
    }) => Promise<any>;
    isGeneratingShotTimelineGrid?: boolean;
    onPanelChange?: (field: string, value: unknown) => void;
    onGridDryRun?: () => Promise<void>;
    // Image model props (shown for start/grid frames)
    episodeImageModel?: string;
    onPanelUpdate?: (updates: Partial<Panel>) => Promise<void>;
}

export function IsolatedReferenceFrame({
    frameType,
    panel,
    episodeId,
    videoModel,
    modelCapabilities,
    onStartFrameChange,
    onOpenImageLightbox,
    shotTimelineGridImage,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelineGrid = false,
    onPanelChange,
    onGridDryRun,
    episodeImageModel,
    onPanelUpdate,
}: IsolatedReferenceFrameProps) {
    const [showHistory, setShowHistory] = useState(false);
    const [historyType, setHistoryType] = useState<"PANEL_IMAGE" | "GRID_IMAGE">(
        frameType === 'grid' ? "GRID_IMAGE" : "PANEL_IMAGE"
    );

    const { updateModel } = usePanelModelUpdate({
        modelType: "image",
        onPanelUpdate,
    });

    const { getHandlers, getLoadingState } = useFrameActions({
        episodeId,
        panel,
        onStartFrameChange,
        onGenerateShotTimelineGrid,
        onOpenImageLightbox,
        onGridDryRun,
        isGeneratingShotTimelineGrid,
    });

    const { endFrameUrl, supportsEndFrame } = useEndFrameData({
        panel,
        modelCapabilities,
    });

    const linkedEndFrame = useLinkedEndFrame(panel, episodeId, endFrameUrl, supportsEndFrame);

    const { frames } = useReferenceFrames({
        panel,
        modelCapabilities,
        onStartFrameChange,
        onGenerateShotTimelineGrid,
        shotTimelineGridImage,
        linkedEndFrame,
        endFrameUrl,
        supportsEndFrame,
    });

    const frame = frames.find(f => f.type === frameType);
    if (!frame) return null;

    const handlers = getHandlers(frame.type, setHistoryType, setShowHistory);
    const loadingState = getLoadingState(frame.type);

    const showModelSelector = (frameType === 'start' || frameType === 'grid') && episodeImageModel && onPanelUpdate;
    const isGenerateDisabled = loadingState.isUploading || (frame.type === 'end' && !frame.isSupported);

    const mergedHistoryWithGenerate = showModelSelector && frame.canGenerate && !!handlers.onHistory;

    const generateControl = showModelSelector && frame.canGenerate ? (
        <div className="flex w-full items-stretch">
            <PanelModelSelector
                panel={panel}
                modelType="image"
                episodeDefaultModel={episodeImageModel}
                onModelChange={updateModel}
                mode="split"
                onPrimaryAction={handlers.onGenerate}
                onPrimaryContextMenu={(e) => {
                    if (handlers.onDryRun) {
                        e.preventDefault();
                        e.stopPropagation();
                        handlers.onDryRun();
                    }
                }}
                primaryLabel={frame.imageUrl ? "重新生成" : "生成"}
                primaryTitle={handlers.onDryRun ? "生成 (右键 Dry Run)" : "生成"}
                isPrimaryLoading={loadingState.isGenerating}
                primaryDisabled={isGenerateDisabled}
                className="flex-1"
                mergeRight={!!handlers.onHistory}
            />
            {handlers.onHistory && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        handlers.onHistory?.();
                    }}
                    className="inline-flex items-center gap-1 rounded-r border border-l-0 border-border/60 bg-background/50 px-2.5 py-1 text-[9px] hover:bg-muted/50 transition-colors"
                    title="历史记录"
                    type="button"
                >
                    <History className="h-3 w-3" />
                    <span>历史</span>
                </button>
            )}
        </div>
    ) : undefined;

    return (
        <div className="flex flex-col gap-2">
            <ReferenceFrameCard
                frame={frame}
                handlers={handlers}
                loadingState={loadingState}
                generateControl={generateControl}
                showInlineHistory={!mergedHistoryWithGenerate}
                showOverlayHistory={!mergedHistoryWithGenerate}
            />

            {frame.type === 'end' && supportsEndFrame && onPanelChange && (
                <div className="flex items-center justify-between px-2 py-1.5 rounded-md bg-muted/30 border border-border/40 mt-1">
                    <span className="text-[9px] text-muted-foreground font-medium">自动链接</span>
                    <div className="flex items-center gap-1.5">
                        {endFrameUrl && panel.autoLinkEndFrame === true && (
                            <span className="text-[8px] text-yellow-500/80">已覆盖</span>
                        )}
                        <Switch
                            className="scale-[0.65] origin-right"
                            checked={panel.autoLinkEndFrame === true}
                            onCheckedChange={(checked) => {
                                onPanelChange('autoLinkEndFrame', checked);
                            }}
                        />
                    </div>
                </div>
            )}

            <ArtifactHistoryDialog
                open={showHistory}
                onOpenChange={setShowHistory}
                resourceType="panel"
                resourceId={panel.id}
                artifactType={historyType}
                title={`分镜 ${panel.order + 1} ${historyType === "PANEL_IMAGE" ? "首帧" : "Grid"} 历史记录`}
                mediaCategory="image"
            />
        </div>
    );
}
