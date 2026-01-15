import { useMemo, useRef, useState, useEffect } from "react";
import { ChevronDown, ChevronRight, Upload, Plus, Sparkles, Save, RefreshCw, CheckCircle2 } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { PanelKeyframe, ShotTimelinePlan } from "@/types/keyframes";
import { FrameDisplay } from "./FrameDisplay";
import { FrameUploadButton } from "./FrameUploadButton";
import { KeyframeItem } from "./KeyframeItem";
import { createKeyframeId, normalizePanelKeyframes, parsePanelKeyframes } from "@/lib/panels/keyframes";

interface KeyframeSectionProps {
    panel: Panel;
    videoModel?: string | null;
    onStartFrameChange?: (url: string | null) => void;
    onKeyframesChange?: (frames: PanelKeyframe[]) => void;
    onGenerateKeyframe?: (options: { timeRatio: number; timeSec?: number; keyframeId?: string; action?: string }) => void;
    isGeneratingKeyframe?: boolean;
    onPreviewImageChange?: (url: string | null) => void;
    // Shot Timeline props
    onGenerateShotTimeline?: (generateGrid?: boolean, saveToPanel?: boolean) => Promise<{ plan: ShotTimelinePlan; formattedTimeline: string; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean }>;
    isGeneratingShotTimeline?: boolean;
    shotTimelinePlan?: ShotTimelinePlan | null;
    shotTimelineGridImage?: string | null;
}

function clamp(value: number, min: number, max: number) {
    return Math.min(max, Math.max(min, value));
}

export function KeyframeSection({
    panel,
    videoModel,
    onStartFrameChange,
    onKeyframesChange,
    onGenerateKeyframe,
    isGeneratingKeyframe,
    onPreviewImageChange,
    onGenerateShotTimeline,
    isGeneratingShotTimeline = false,
    shotTimelinePlan,
    shotTimelineGridImage,
}: KeyframeSectionProps) {
    const keyframeFileInputRef = useRef<HTMLInputElement>(null);
    const [isUploadingKeyframe, setIsUploadingKeyframe] = useState(false);
    const [isExpanded, setIsExpanded] = useState(true);
    const [showShotTimeline, setShowShotTimeline] = useState(false);
    const [localShotTimelinePlan, setLocalShotTimelinePlan] = useState<ShotTimelinePlan | null>(shotTimelinePlan || null);
    const [localShotTimelineGridImage, setLocalShotTimelineGridImage] = useState<string | null>(shotTimelineGridImage || null);
    const duration = panel.targetVideoDuration ?? panel.videoDuration ?? 5;
    const keyframes = useMemo(
        () => normalizePanelKeyframes(parsePanelKeyframes(panel.keyframes), duration),
        [panel.keyframes, duration]
    );

    // Check if panel has saved shot timeline
    const hasSavedShotTimeline = !!(panel.shotTimeline || panel.shotTimelineGridImageUrl);
    
    // Load saved data when panel changes
    useEffect(() => {
        if (panel.shotTimelineGridImageUrl) {
            // Always sync with panel's saved data if it exists
            if (panel.shotTimelineGridImageUrl !== localShotTimelineGridImage) {
                setLocalShotTimelineGridImage(panel.shotTimelineGridImageUrl);
            }
            setShowShotTimeline(true);
        }
    }, [panel.shotTimelineGridImageUrl, localShotTimelineGridImage]);

    // Update local state when props change (from generation)
    useEffect(() => {
        if (shotTimelinePlan) {
            setLocalShotTimelinePlan(shotTimelinePlan);
        }
        if (shotTimelineGridImage) {
            setLocalShotTimelineGridImage(shotTimelineGridImage);
        }
    }, [shotTimelinePlan, shotTimelineGridImage]);



    const uploadImage = async (
        file: File,
        setUploading: React.Dispatch<React.SetStateAction<boolean>>,
        onSuccess?: (url: string) => void
    ) => {
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append("file", file);

            const response = await fetch(`/api/episodes/${panel.episodeId}/panels/${panel.id}/end-frame`, {
                method: "PUT",
                body: formData,
            });

            if (response.ok) {
                const { imageUrl } = await response.json();
                onSuccess?.(imageUrl);
            }
        } finally {
            setUploading(false);
        }
    };



    const handleAddKeyframe = (imageUrl: string) => {
        const lastRatio = keyframes.length > 0 ? keyframes[keyframes.length - 1].timeRatio : 0;
        const nextRatio = keyframes.length === 0
            ? 1
            : Number(((lastRatio + 1) / 2).toFixed(2));
        const nextFrame: PanelKeyframe = {
            id: createKeyframeId(),
            timeRatio: clamp(nextRatio, 0, 1),
            timeSec: Number((clamp(nextRatio, 0, 1) * duration).toFixed(2)),
            imageUrl,
            // Default to panel action if no image provided (i.e. empty slot)
            action: imageUrl ? undefined : panel.action,
        };
        onKeyframesChange?.([...keyframes, nextFrame]);
    };

    const handleAddEmptyKeyframe = () => {
        handleAddKeyframe("");
    };

    const handleKeyframeUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            uploadImage(file, setIsUploadingKeyframe, handleAddKeyframe);
        }
        if (keyframeFileInputRef.current) keyframeFileInputRef.current.value = "";
    };

    const updateKeyframes = (frames: PanelKeyframe[]) => {
        onKeyframesChange?.(frames);
    };

    const handleUpdateRatio = (id: string, value: string) => {
        const ratio = Number(value);
        if (!Number.isFinite(ratio)) return;
        const nextRatio = clamp(ratio, 0, 1);
        const nextFrames = keyframes.map((frame) => {
            if (frame.id !== id) return frame;
            return {
                ...frame,
                timeRatio: nextRatio,
                timeSec: Number((nextRatio * duration).toFixed(2)),
            };
        });
        updateKeyframes(nextFrames);
    };

    const handleUpdateTimeSec = (id: string, value: string) => {
        const seconds = Number(value);
        if (!Number.isFinite(seconds)) return;
        const nextRatio = duration > 0 ? clamp(seconds / duration, 0, 1) : 0;
        const nextFrames = keyframes.map((frame) => {
            if (frame.id !== id) return frame;
            return {
                ...frame,
                timeSec: Number(seconds.toFixed(2)),
                timeRatio: nextRatio,
            };
        });
        updateKeyframes(nextFrames);
    };

    const handleRemoveKeyframe = (id: string) => {
        updateKeyframes(keyframes.filter(frame => frame.id !== id));
    };

    const handleUpdateAction = (id: string, action: string) => {
        const nextFrames = keyframes.map((frame) => {
            if (frame.id !== id) return frame;
            return { ...frame, action };
        });
        updateKeyframes(nextFrames);
    };

    const handleUpdateLabel = (id: string, label: string) => {
        const nextFrames = keyframes.map((frame) => {
            if (frame.id !== id) return frame;
            return { ...frame, label };
        });
        updateKeyframes(nextFrames);
    };

    return (
        <div className="space-y-2">
            <div
                className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-2.5 py-1.5"
            >
                <div
                    className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground/90 cursor-pointer select-none flex-1"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    <div className="h-3 w-0.5 rounded-full bg-amber-500" />
                    {isExpanded ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                    关键帧
                </div>

                {/* Icon Buttons */}
                <div className="flex items-center gap-2">
                    {onGenerateShotTimeline && (
                        <>
                            {hasSavedShotTimeline && (
                                <span className="text-[10px] text-muted-foreground bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                                    <CheckCircle2 className="h-2.5 w-2.5" />
                                    已保存
                                </span>
                            )}
                            <button
                                onClick={async (e) => {
                                    e.stopPropagation();
                                    try {
                                        const result = await onGenerateShotTimeline(true, false);
                                        if (result) {
                                            setLocalShotTimelinePlan(result.plan);
                                            if (result.gridImage?.imageData) {
                                                setLocalShotTimelineGridImage(result.gridImage.imageData);
                                            } else if (result.gridImageUrl) {
                                                setLocalShotTimelineGridImage(result.gridImageUrl);
                                            }
                                            setShowShotTimeline(true);
                                        }
                                    } catch (error) {
                                        // Error handled by hook
                                    }
                                }}
                                disabled={isGeneratingShotTimeline || !panel.imageUrl}
                                className="h-7 px-2 shrink-0 rounded-md border border-border/50 bg-background flex items-center justify-center gap-1 text-[10px] font-medium text-muted-foreground hover:text-primary hover:border-primary/50 hover:bg-primary/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                title="智能生成 Shot Timeline"
                            >
                                <Sparkles className="h-3 w-3" />
                                {isGeneratingShotTimeline ? "生成中..." : hasSavedShotTimeline ? "重新生成" : "Shot Timeline"}
                            </button>
                        </>
                    )}
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            keyframeFileInputRef.current?.click();
                        }}
                        className="h-7 w-7 shrink-0 rounded-md border border-border/50 bg-background flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/50 hover:bg-primary/5 transition-colors"
                        title="上传关键帧"
                    >
                        <Upload className="h-3.5 w-3.5" />
                    </button>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            handleAddEmptyKeyframe();
                        }}
                        className="h-7 w-7 shrink-0 rounded-md border border-border/50 bg-background flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/50 hover:bg-primary/5 transition-colors"
                        title="添加空帧"
                    >
                        <Plus className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-[10px] text-muted-foreground bg-background/70 border border-border/60 px-1.5 py-0.5 rounded-md">
                        {keyframes.length} 张
                    </span>
                </div>
            </div>

            {isExpanded && (
                <div className="space-y-3 p-2.5 rounded-md border border-border/60 bg-muted/10 animate-in fade-in slide-in-from-top-2 duration-200">
                    {/* Start Frame - Clickable to return to start view */}
                    {panel.imageUrl && (
                        <div className="rounded-md border border-border/60 bg-background/50 overflow-hidden shadow-sm hover:shadow-md transition-all">
                            <div className="flex gap-3 p-2.5">
                                <div
                                    className="relative group shrink-0 cursor-pointer"
                                    onClick={() => onPreviewImageChange?.(panel.imageUrl)}
                                >
                                    <div className="w-40">
                                        <FrameDisplay
                                            imageUrl={panel.imageUrl}
                                            alt="Start frame"
                                            onPreview={onPreviewImageChange}
                                            onRemove={() => onStartFrameChange?.(null)}
                                        />
                                    </div>
                                </div>
                                <div className="flex-1 flex items-center">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm font-semibold text-foreground">起始帧</span>
                                            <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">0%</span>
                                        </div>
                                        <p className="text-xs text-muted-foreground">点击缩略图可在中央大图查看</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Shot Timeline Section */}
                    {(showShotTimeline || hasSavedShotTimeline) && (localShotTimelinePlan || localShotTimelineGridImage || panel.shotTimelineGridImageUrl) && (
                        <div className="space-y-2 p-3 rounded-md border border-primary/20 bg-primary/5">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <h4 className="text-sm font-semibold text-foreground">Shot Timeline</h4>
                                    {hasSavedShotTimeline && (
                                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded flex items-center gap-1">
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            已保存
                                        </span>
                                    )}
                                    {!hasSavedShotTimeline && (localShotTimelinePlan || localShotTimelineGridImage) && (
                                        <span className="text-[10px] text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded">
                                            未保存
                                        </span>
                                    )}
                                </div>
                                <button
                                    onClick={() => setShowShotTimeline(false)}
                                    className="text-xs text-muted-foreground hover:text-foreground"
                                >
                                    隐藏
                                </button>
                            </div>
                            {localShotTimelinePlan && (
                                <div className="space-y-1 text-xs text-muted-foreground">
                                    <p>Phase 数量: {localShotTimelinePlan.phaseCount}</p>
                                    {localShotTimelinePlan.reasoning && (
                                        <p className="italic">{localShotTimelinePlan.reasoning}</p>
                                    )}
                                </div>
                            )}
                            {(localShotTimelineGridImage || panel.shotTimelineGridImageUrl) && (
                                <div className="mt-2">
                                    <img
                                        src={localShotTimelineGridImage || panel.shotTimelineGridImageUrl || undefined}
                                        alt="Shot Timeline Grid"
                                        className="w-full rounded-md border border-border/60 cursor-pointer hover:opacity-90 transition-opacity"
                                        onClick={() => onPreviewImageChange?.(localShotTimelineGridImage || panel.shotTimelineGridImageUrl || null)}
                                    />
                                    <p className="text-xs text-muted-foreground mt-1">点击查看大图</p>
                                </div>
                            )}
                            {/* Action Buttons */}
                            <div className="flex items-center gap-2 pt-2 border-t border-border/40">
                                {!hasSavedShotTimeline && (localShotTimelinePlan || localShotTimelineGridImage) && onGenerateShotTimeline && (
                                    <button
                                        onClick={async (e) => {
                                            e.stopPropagation();
                                            try {
                                                const result = await onGenerateShotTimeline(true, true);
                                                if (result?.saved) {
                                                    setShowShotTimeline(true);
                                                }
                                            } catch (error) {
                                                // Error handled by hook
                                            }
                                        }}
                                        disabled={isGeneratingShotTimeline}
                                        className="flex-1 h-7 px-2 rounded-md border border-primary/50 bg-primary/10 text-primary hover:bg-primary/20 flex items-center justify-center gap-1.5 text-[10px] font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <Save className="h-3 w-3" />
                                        保存到分镜
                                    </button>
                                )}
                                {onGenerateShotTimeline && (
                                    <button
                                        onClick={async (e) => {
                                            e.stopPropagation();
                                            try {
                                                const result = await onGenerateShotTimeline(true, false);
                                                if (result) {
                                                    setLocalShotTimelinePlan(result.plan);
                                                    if (result.gridImage?.imageData) {
                                                        setLocalShotTimelineGridImage(result.gridImage.imageData);
                                                    } else if (result.gridImageUrl) {
                                                        setLocalShotTimelineGridImage(result.gridImageUrl);
                                                    }
                                                    setShowShotTimeline(true);
                                                }
                                            } catch (error) {
                                                // Error handled by hook
                                            }
                                        }}
                                        disabled={isGeneratingShotTimeline || !panel.imageUrl}
                                        className="flex-1 h-7 px-2 rounded-md border border-border/50 bg-background hover:bg-muted flex items-center justify-center gap-1.5 text-[10px] font-medium text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <RefreshCw className="h-3 w-3" />
                                        重新生成
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {keyframes.length > 0 && (
                        <div className="space-y-2">
                            {keyframes.map((frame, index) => (
                                <KeyframeItem
                                    key={frame.id}
                                    frame={frame}
                                    index={index}
                                    panelAction={panel.action}
                                    videoModel={videoModel}
                                    isGeneratingKeyframe={isGeneratingKeyframe}
                                    onRemove={handleRemoveKeyframe}
                                    onUpdateRatio={handleUpdateRatio}
                                    onUpdateTimeSec={handleUpdateTimeSec}
                                    onUpdateAction={handleUpdateAction}
                                    onUpdateLabel={handleUpdateLabel}
                                    onGenerate={onGenerateKeyframe}
                                    onPreviewImageChange={onPreviewImageChange}
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
