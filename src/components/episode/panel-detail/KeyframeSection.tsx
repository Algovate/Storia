import { useMemo, useRef, useState } from "react";
import { Input, Button } from "@/components/ui";
import { Wand2 } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { PanelKeyframe } from "@/types/keyframes";
import { FrameDisplay } from "./FrameDisplay";
import { FrameUploadButton } from "./FrameUploadButton";
import { createKeyframeId, normalizePanelKeyframes, parsePanelKeyframes } from "@/lib/panels/keyframes";
import { supportsEndFrame } from "@/lib/video/modelCapabilities";

interface KeyframeSectionProps {
    panel: Panel;
    videoModel?: string | null;
    onStartFrameChange?: (url: string | null) => void;
    onKeyframesChange?: (frames: PanelKeyframe[]) => void;
    onGenerateKeyframe?: (options: { timeRatio: number; timeSec?: number; keyframeId?: string }) => void;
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
    const duration = panel.targetVideoDuration ?? panel.videoDuration ?? 5;
    const keyframes = useMemo(
        () => normalizePanelKeyframes(parsePanelKeyframes(panel.keyframes), duration),
        [panel.keyframes, duration]
    );
    const canGenerate = !!videoModel && supportsEndFrame(videoModel);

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
        };
        onKeyframesChange?.([...keyframes, nextFrame]);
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

    return (
        <div className="space-y-3">
            <h4 className="text-sm font-medium flex items-center gap-2">
                <div className="h-1 w-1 rounded-full bg-primary/50" />
                关键帧
            </h4>

            <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                    <div className="flex items-center justify-between pl-1 h-[15px]">
                        <span className="text-[10px] text-muted-foreground">起始帧 (0%)</span>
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

                <div className="space-y-1.5">
                    <div className="flex items-center justify-between pl-1 h-[15px]">
                        <span className="text-[10px] text-muted-foreground">新增关键帧</span>
                    </div>

                    <FrameUploadButton
                        onUpload={handleKeyframeUpload}
                        isLoading={isUploadingKeyframe}
                        type="end"
                        label="上传关键帧"
                        fileInputRef={keyframeFileInputRef}
                    />
                </div>
            </div>

            {keyframes.length > 0 && (
                <div className="space-y-2">
                    {keyframes.map((frame) => (
                        <div key={frame.id} className="flex gap-3 items-start">
                            <div className="w-[140px] shrink-0">
                                <FrameDisplay
                                    imageUrl={frame.imageUrl}
                                    alt="Keyframe"
                                    onPreview={onPreviewImageChange}
                                    onRemove={() => handleRemoveKeyframe(frame.id)}
                                />
                            </div>
                            <div className="flex-1 grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                    <label className="text-[10px] text-muted-foreground">比例 (0-1)</label>
                                    <Input
                                        type="number"
                                        step="0.01"
                                        min={0}
                                        max={1}
                                        value={Number.isFinite(frame.timeRatio) ? frame.timeRatio : ""}
                                        onChange={(e) => handleUpdateRatio(frame.id, e.target.value)}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] text-muted-foreground">秒</label>
                                    <Input
                                        type="number"
                                        step="0.1"
                                        min={0}
                                        value={Number.isFinite(frame.timeSec ?? NaN) ? frame.timeSec : ""}
                                        onChange={(e) => handleUpdateTimeSec(frame.id, e.target.value)}
                                    />
                                </div>
                                {onGenerateKeyframe && canGenerate && (
                                    <div className="col-span-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="gap-1"
                                            onClick={() => onGenerateKeyframe({
                                                timeRatio: frame.timeRatio,
                                                timeSec: frame.timeSec,
                                                keyframeId: frame.id,
                                            })}
                                            disabled={isGeneratingKeyframe}
                                        >
                                            <Wand2 className="h-3 w-3" />
                                            {isGeneratingKeyframe ? "生成中..." : "生成关键帧"}
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
