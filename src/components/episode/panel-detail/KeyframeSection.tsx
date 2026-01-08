import { useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { PanelKeyframe } from "@/types/keyframes";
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
}: KeyframeSectionProps) {
    const startFileInputRef = useRef<HTMLInputElement>(null);
    const keyframeFileInputRef = useRef<HTMLInputElement>(null);
    const [isUploadingStart, setIsUploadingStart] = useState(false);
    const [isUploadingKeyframe, setIsUploadingKeyframe] = useState(false);
    const [isExpanded, setIsExpanded] = useState(true);
    const duration = panel.targetVideoDuration ?? panel.videoDuration ?? 5;
    const keyframes = useMemo(
        () => normalizePanelKeyframes(parsePanelKeyframes(panel.keyframes), duration),
        [panel.keyframes, duration]
    );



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

    const handleStartUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) uploadImage(file, setIsUploadingStart, onStartFrameChange);
        if (startFileInputRef.current) startFileInputRef.current.value = "";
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

    return (
        <div className="space-y-2">
            <div
                className="flex items-center justify-between cursor-pointer select-none rounded-md border border-border/60 bg-muted/30 px-2.5 py-1.5"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground/90">
                    <div className="h-3 w-0.5 rounded-full bg-amber-500" />
                    {isExpanded ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                    关键帧
                </div>
                <span className="text-[10px] text-muted-foreground bg-background/70 border border-border/60 px-1.5 py-0.5 rounded-md">
                    {keyframes.length} 张
                </span>
            </div>

            {isExpanded && (
                <div className="space-y-3 p-2.5 rounded-md border border-border/60 bg-muted/10 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="grid gap-3 md:grid-cols-2">
                        <div className="space-y-2 rounded-md border border-border/60 bg-background/70 p-2 shadow-sm">
                            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                                <span className="font-medium">起始帧</span>
                                <span className="rounded-md border border-border/60 bg-background px-1.5 py-0.5 text-[10px]">0%</span>
                            </div>

                            {panel.imageUrl ? (
                                <FrameDisplay
                                    imageUrl={panel.imageUrl}
                                    alt="Start frame"
                                    onPreview={onPreviewImageChange}
                                    onRemove={() => onStartFrameChange?.(null)}
                                />
                            ) : (
                                <FrameUploadButton
                                    onUpload={handleStartUpload}
                                    isLoading={isUploadingStart}
                                    type="start"
                                    fileInputRef={startFileInputRef}
                                />
                            )}
                        </div>

                        <div className="space-y-2 rounded-md border border-border/60 bg-background/70 p-2 shadow-sm">
                            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                                <span className="font-medium">新增关键帧</span>
                                <span className="rounded-md border border-border/60 bg-background px-1.5 py-0.5 text-[10px]">建议分段</span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <FrameUploadButton
                                    onUpload={handleKeyframeUpload}
                                    isLoading={isUploadingKeyframe}
                                    type="end"
                                    label="上传关键帧"
                                    fileInputRef={keyframeFileInputRef}
                                />
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleAddEmptyKeyframe();
                                    }}
                                    className="h-8 rounded-md border border-border/60 bg-background/70 px-3 text-[11px] font-medium text-foreground transition hover:border-foreground/20 hover:bg-background shadow-sm"
                                >
                                    + 空帧
                                </button>
                            </div>
                        </div>
                    </div>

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
