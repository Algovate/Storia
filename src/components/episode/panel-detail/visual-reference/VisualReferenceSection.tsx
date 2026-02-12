/**
 * Visual Reference Section Component
 * 
 * Main component for managing visual references in panel details.
 * Displays start frame, end frame, and grid image with upload/generation controls.
 * Adapts UI based on video model capabilities.
 */

import { useState, useEffect } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";
import { ReferenceFrameCard } from "./ReferenceFrameCard";
import type { ReferenceFrameData } from "./types";
import { Switch } from "@/components/ui";
import { ArtifactHistoryDialog } from "@/components/artifacts";
import { useLinkedEndFrame } from "./useLinkedEndFrame";
import { useFrameActions } from "./useFrameActions";
import { useReferenceFrames } from "./useReferenceFrames";
import { useEndFrameData } from "./useEndFrameData";

interface VisualReferenceSectionProps {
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
    }) => Promise<{
        plan: any;
        formattedTimeline: string | null;
        gridImage?: { imageData: string; mimeType: string; prompt: string } | null;
        gridImageUrl?: string | null;
        saved?: boolean;
        savedPlan?: boolean;
        savedGrid?: boolean
    }>;
    isGeneratingShotTimelineGrid?: boolean;
    onPanelChange?: (field: string, value: unknown) => void;
    onGridDryRun?: () => Promise<void>;
}

export function VisualReferenceSection({
    panel,
    episodeId,
    modelCapabilities,
    onStartFrameChange,
    onOpenImageLightbox,
    shotTimelineGridImage,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelineGrid = false,
    onPanelChange,
    onGridDryRun,
}: VisualReferenceSectionProps) {
    // History dialog state
    const [showHistory, setShowHistory] = useState(false);
    const [historyType, setHistoryType] = useState<"PANEL_IMAGE" | "GRID_IMAGE">("GRID_IMAGE");

    // 1. Hooks for logic aggregation
    const { getHandlers, getLoadingState } = useFrameActions({
        episodeId,
        panel,
        onStartFrameChange,
        onGenerateShotTimelineGrid,
        onOpenImageLightbox,
        onGridDryRun,
        isGeneratingShotTimelineGrid,
    });

    // 2. Get end frame data
    const { endFrameUrl, supportsEndFrame } = useEndFrameData({
        panel,
        modelCapabilities,
    });

    // 3. Get linked end frame
    const linkedEndFrame = useLinkedEndFrame(panel, episodeId, endFrameUrl, supportsEndFrame);

    // 4. Build frames list
    const { frames, hasContent } = useReferenceFrames({
        panel,
        modelCapabilities,
        onStartFrameChange,
        onGenerateShotTimelineGrid,
        shotTimelineGridImage,
        linkedEndFrame,
        endFrameUrl,
        supportsEndFrame,
    });

    // Expansion state
    const [isExpanded, setIsExpanded] = useState(hasContent);

    useEffect(() => {
        if (!hasContent) {
            setIsExpanded(false);
        }
    }, [hasContent]);

    // Status icons helper
    const getStatusIcon = (frame: ReferenceFrameData) => {
        if (!frame.isSupported) return { icon: '-', color: 'text-muted-foreground/50' };
        if (frame.imageUrl) return { icon: '✓', color: 'text-emerald-500' };
        return { icon: '○', color: 'text-muted-foreground/60' };
    };

    return (
        <div className="space-y-2">
            {/* Header */}
            <div className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-3 py-1.5">
                <div
                    className="flex items-center gap-2 text-[11px] font-semibold text-foreground/90 cursor-pointer select-none flex-1"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    <div className="h-3.5 w-1 rounded-full bg-blue-500" />
                    {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    ) : (
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                    <span className="text-xs font-semibold">视觉参考</span>

                    {/* Status indicators */}
                    <div className="flex items-center gap-1.5 text-[10px] ml-2">
                        {frames.map((frame, idx) => {
                            const status = getStatusIcon(frame);
                            return (
                                <div key={frame.type} className="flex items-center gap-1">
                                    {idx > 0 && <span className="text-muted-foreground/40">/</span>}
                                    <span className={status.color} title={frame.label}>
                                        {status.icon}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Content */}
            {isExpanded && (
                <div className="p-3 rounded-md border border-border/60 bg-muted/10 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="grid grid-cols-3 gap-3">
                        {frames.map((frame) => (
                            <div key={frame.type} className="flex flex-col gap-2">
                                <ReferenceFrameCard
                                    frame={frame}
                                    handlers={getHandlers(frame.type, setHistoryType, setShowHistory)}
                                    loadingState={getLoadingState(frame.type)}
                                />

                                {/* Auto Link End Frame Toggle - shown below end frame */}
                                {frame.type === 'end' && supportsEndFrame && onPanelChange && (
                                    <div className="flex items-center justify-between px-2 py-1.5 rounded-md bg-muted/30 border border-border/40">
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
                            </div>
                        ))}
                    </div>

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
            )}
        </div>
    );
}
