import { useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui";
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
        <div className="space-y-4 rounded-2xl border bg-gradient-to-br from-amber-50/60 via-background to-sky-50/40 p-4 shadow-sm dark:from-muted/30 dark:via-background dark:to-muted/10">
            <div
                className="flex items-center justify-between cursor-pointer select-none"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <h4 className="text-base font-semibold font-serif tracking-wide flex items-center gap-2">
                    {isExpanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
                    关键帧
                </h4>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-300/40 dark:bg-amber-200/10 dark:text-amber-200">
                    已添加 {keyframes.length} 张
                </span>
            </div>

            {isExpanded && (
                <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="grid gap-4 lg:grid-cols-2">
                        <div className="space-y-2 rounded-xl border bg-background/80 p-3 shadow-sm">
                            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                <span className="font-medium">起始帧</span>
                                <span className="rounded-full border border-border/60 bg-background px-2 py-0.5">0%</span>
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

                        <div className="space-y-2 rounded-xl border bg-background/80 p-3 shadow-sm">
                            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                <span className="font-medium">新增关键帧</span>
                                <span className="rounded-full border border-border/60 bg-background px-2 py-0.5">建议分段</span>
                            </div>

                            <div className="flex flex-wrap gap-2">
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
                                    className="h-[34px] rounded-lg border border-border/60 bg-background/70 px-3 text-xs font-medium text-foreground transition hover:border-foreground/20 hover:bg-background shadow-sm"
                                >
                                    + 空帧
                                </button>
                            </div>
                        </div>
                    </div>

                    {keyframes.length > 0 && (
                        <div className="space-y-3">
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
