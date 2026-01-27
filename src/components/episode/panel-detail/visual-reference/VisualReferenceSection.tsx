/**
 * Visual Reference Section Component
 * 
 * Main component for managing visual references in panel details.
 * Displays start frame, end frame, and grid image with upload/generation controls.
 * Adapts UI based on video model capabilities.
 */

import { useState, useMemo, useEffect } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";
import { parsePanelKeyframes } from "@/lib/panels/keyframes";
import { canGenerateGrid } from "@/lib/modelCapabilities/gridSupport";
import { ReferenceFrameCard } from "./ReferenceFrameCard";
import type { ReferenceFrameData, FrameActionHandlers, FrameLoadingState } from "./types";
import { Switch, Button } from "@/components/ui";
import { ArtifactHistoryDialog } from "@/components/artifacts";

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

// Custom hook for managing linked end frame logic
function useLinkedEndFrame(
    panel: Panel,
    episodeId: string,
    endFrameUrl: string | null,
    supportsEndFrame: boolean
) {
    const [linkedEndFrame, setLinkedEndFrame] = useState<{ imageUrl: string | null; isGrid: boolean } | null>(null);

    useEffect(() => {
        const fetchLinkedFrame = async () => {
            if (panel.autoLinkEndFrame !== true || endFrameUrl || !supportsEndFrame) {
                setLinkedEndFrame(null);
                return;
            }

            try {
                const res = await fetch(`/api/episodes/${episodeId}/panels/${panel.id}/next`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.nextPanel) {
                        const url = data.nextPanel.shotTimelineGridImageUrl || data.nextPanel.imageUrl;
                        const isGrid = !!data.nextPanel.shotTimelineGridImageUrl;
                        if (url) {
                            setLinkedEndFrame({ imageUrl: url, isGrid });
                        } else {
                            setLinkedEndFrame(null);
                        }
                    } else {
                        setLinkedEndFrame(null);
                    }
                }
            } catch (e) {
                console.error("Failed to fetch linked end frame", e);
            }
        };

        fetchLinkedFrame();
    }, [panel.autoLinkEndFrame, panel.id, episodeId, endFrameUrl, supportsEndFrame]);

    return linkedEndFrame;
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
    // Loading states
    const [isUploadingStartFrame, setIsUploadingStartFrame] = useState(false);
    const [isGeneratingStartFrame, setIsGeneratingStartFrame] = useState(false);
    const [isUploadingEndFrame, setIsUploadingEndFrame] = useState(false);
    const [isGeneratingEndFrame, setIsGeneratingEndFrame] = useState(false);

    // History dialog state
    const [showHistory, setShowHistory] = useState(false);
    const [historyType, setHistoryType] = useState<"PANEL_IMAGE" | "GRID_IMAGE">("GRID_IMAGE");

    // Extract model capabilities
    const supportsStartFrame = modelCapabilities?.supportsStartFrame ?? true;
    const supportsEndFrame = modelCapabilities?.supportsEndFrame ?? true;
    const canShowGrid = useMemo(() =>
        canGenerateGrid(modelCapabilities) || !!onGenerateShotTimelineGrid,
        [modelCapabilities, onGenerateShotTimelineGrid]
    );

    // Find end frame from keyframes
    const endFrameUrl = useMemo(() => {
        if (!panel.keyframes) return null;
        try {
            const keyframes = parsePanelKeyframes(panel.keyframes);
            if (keyframes.length === 0) return null;

            const endFrameCandidate = keyframes.find(kf => kf.timeRatio >= 1.0)
                || keyframes[keyframes.length - 1];

            return endFrameCandidate?.imageUrl || null;
        } catch {
            return null;
        }
    }, [panel.keyframes]);

    // Grid image URL (ensure it's string | null, not undefined)
    const gridImageUrl = shotTimelineGridImage || panel.shotTimelineGridImageUrl || null;

    // Use custom hook for linked end frame
    const linkedEndFrame = useLinkedEndFrame(panel, episodeId, endFrameUrl, supportsEndFrame);

    // Build frame data
    const frames: ReferenceFrameData[] = useMemo(() => {
        // Logic to determine effective end frame
        const isAutoLinked = panel.autoLinkEndFrame === true && !endFrameUrl && !!linkedEndFrame?.imageUrl;
        const effectiveEndFrameUrl = endFrameUrl || (isAutoLinked ? linkedEndFrame?.imageUrl : null);

        return [
            {
                type: 'start',
                imageUrl: panel.imageUrl,
                label: '起始帧',
                status: panel.imageUrl ? (supportsStartFrame ? 'active' : 'disabled') : 'inactive',
                isSupported: supportsStartFrame,
                canUpload: supportsStartFrame && !!onStartFrameChange,
                canGenerate: supportsStartFrame,
                canRemove: supportsStartFrame && !!panel.imageUrl && !!onStartFrameChange,
            },
            {
                type: 'end',
                imageUrl: effectiveEndFrameUrl,
                label: isAutoLinked ? (linkedEndFrame?.isGrid ? '尾帧 (Linked Grid)' : '尾帧 (Linked)') : '尾帧',
                status: effectiveEndFrameUrl ? (supportsEndFrame ? 'active' : 'disabled') : 'inactive',
                isSupported: supportsEndFrame,
                canUpload: supportsEndFrame,
                canGenerate: false, // 尾帧不支持生成，仅支持上传；主要用于与后续分镜链接
                canRemove: false, // End frame is managed through keyframes
            },
            {
                type: 'grid',
                imageUrl: gridImageUrl,
                label: 'Grid',
                status: gridImageUrl ? 'active' : 'inactive',
                isSupported: canShowGrid,
                canUpload: false, // Grid is always generated, never uploaded
                canGenerate: canShowGrid && !!onGenerateShotTimelineGrid,
                canRemove: false,
            },
        ]
    }, [panel.imageUrl, endFrameUrl, gridImageUrl, supportsStartFrame, supportsEndFrame, canShowGrid, onStartFrameChange, onGenerateShotTimelineGrid, linkedEndFrame, panel.autoLinkEndFrame]);

    // Check if section has any content
    const hasContent = useMemo(() =>
        frames.some(f => f.imageUrl || f.isSupported),
        [frames]
    );

    // Expansion state
    const [isExpanded, setIsExpanded] = useState(hasContent);

    useEffect(() => {
        if (!hasContent) {
            setIsExpanded(false);
        }
    }, [hasContent]);

    // Upload handlers
    const handleStartFrameUpload = async (file: File) => {
        if (!onStartFrameChange) return;

        setIsUploadingStartFrame(true);
        try {
            const arrayBuffer = await file.arrayBuffer();
            const base64Data = Buffer.from(arrayBuffer).toString("base64");

            const response = await fetch(`/api/episodes/${episodeId}/panels/${panel.id}/image`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    imageData: base64Data,
                    mimeType: file.type
                }),
            });

            if (!response.ok) throw new Error("Upload failed");

            const data = await response.json();
            if (data.imageUrl) {
                onStartFrameChange(data.imageUrl);
            }
        } catch (error) {
            console.error("Failed to upload start frame:", error);
        } finally {
            setIsUploadingStartFrame(false);
        }
    };

    const handleEndFrameUpload = async (file: File) => {
        setIsUploadingEndFrame(true);
        try {
            const formData = new FormData();
            formData.append("file", file);

            const response = await fetch(`/api/episodes/${episodeId}/panels/${panel.id}/end-frame`, {
                method: "PUT",
                body: formData,
            });

            if (!response.ok) throw new Error("Upload failed");

            // End frame is stored in keyframes, need to refresh
            window.location.reload();
        } catch (error) {
            console.error("Failed to upload end frame:", error);
        } finally {
            setIsUploadingEndFrame(false);
        }
    };

    // Generation handlers
    const handleGenerateStartFrame = async () => {
        setIsGeneratingStartFrame(true);
        try {
            const response = await fetch(`/api/episodes/${episodeId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId: panel.id }),
            });

            if (!response.ok) throw new Error("Generation failed");
            // Image will be updated via socket/refetch
        } catch (error) {
            console.error("Failed to generate start frame:", error);
        } finally {
            setIsGeneratingStartFrame(false);
        }
    };

    const handleGenerateEndFrame = async () => {
        setIsGeneratingEndFrame(true);
        try {
            const response = await fetch(`/api/episodes/${episodeId}/panels/${panel.id}/end-frame`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ timeRatio: 1.0 }),
            });

            if (!response.ok) throw new Error("Generation failed");
            // End frame will be updated via socket/refetch
        } catch (error) {
            console.error("Failed to generate end frame:", error);
        } finally {
            setIsGeneratingEndFrame(false);
        }
    };

    const handleGenerateGrid = async () => {
        if (!onGenerateShotTimelineGrid) return;
        await onGenerateShotTimelineGrid({
            regeneratePlan: false,
            saveToPanel: true
        });
    };

    // Build handlers for each frame type
    const getHandlers = (frameType: 'start' | 'end' | 'grid'): FrameActionHandlers => {
        const handlers: FrameActionHandlers = {
            onPreview: onOpenImageLightbox,
        };

        if (frameType === 'start') {
            handlers.onUpload = handleStartFrameUpload;
            handlers.onGenerate = handleGenerateStartFrame;
            handlers.onRemove = onStartFrameChange ? () => onStartFrameChange(null) : undefined;
            handlers.onHistory = () => {
                setHistoryType("PANEL_IMAGE");
                setShowHistory(true);
            };
        } else if (frameType === 'end') {
            handlers.onUpload = handleEndFrameUpload;
            handlers.onGenerate = handleGenerateEndFrame;
        } else if (frameType === 'grid') {
            handlers.onGenerate = handleGenerateGrid;
            handlers.onHistory = () => {
                setHistoryType("GRID_IMAGE");
                setShowHistory(true);
            };
            handlers.onDryRun = onGridDryRun;
        }

        return handlers;
    };

    // Build loading states for each frame type
    const getLoadingState = (frameType: 'start' | 'end' | 'grid'): FrameLoadingState => {
        if (frameType === 'start') {
            return {
                isUploading: isUploadingStartFrame,
                isGenerating: isGeneratingStartFrame,
            };
        } else if (frameType === 'end') {
            return {
                isUploading: isUploadingEndFrame,
                isGenerating: isGeneratingEndFrame,
            };
        } else {
            return {
                isUploading: false,
                isGenerating: isGeneratingShotTimelineGrid,
            };
        }
    };

    // Status indicators for header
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
                                    handlers={getHandlers(frame.type)}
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
