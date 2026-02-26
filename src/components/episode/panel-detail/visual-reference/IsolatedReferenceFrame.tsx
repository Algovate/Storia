"use client";

import { useState } from "react";
import type { Panel } from "@/types/episode";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";
import { ReferenceFrameCard } from "./ReferenceFrameCard";
import { Switch } from "@/components/ui/switch";
import { ArtifactHistoryDialog } from "@/components/artifacts";
import { useLinkedEndFrame } from "./useLinkedEndFrame";
import { useFrameActions } from "./useFrameActions";
import { useReferenceFrames } from "./useReferenceFrames";
import { useEndFrameData } from "./useEndFrameData";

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
}: IsolatedReferenceFrameProps) {
    const [showHistory, setShowHistory] = useState(false);
    const [historyType, setHistoryType] = useState<"PANEL_IMAGE" | "GRID_IMAGE">(
        frameType === 'grid' ? "GRID_IMAGE" : "PANEL_IMAGE"
    );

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

    return (
        <div className="flex flex-col gap-2">
            <ReferenceFrameCard
                frame={frame}
                handlers={getHandlers(frame.type, setHistoryType, setShowHistory)}
                loadingState={getLoadingState(frame.type)}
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
