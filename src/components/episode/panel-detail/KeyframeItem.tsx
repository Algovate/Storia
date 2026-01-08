import { Input } from "@/components/ui";
import { Trash2 } from "lucide-react";
import type { PanelKeyframe } from "@/types/keyframes";
import { FrameDisplay } from "./FrameDisplay";
import { KeyframeGenerator } from "./KeyframeGenerator";

interface KeyframeItemProps {
    frame: PanelKeyframe;
    index: number;
    panelAction?: string;
    videoModel?: string | null;
    isGeneratingKeyframe?: boolean;
    onRemove: (id: string) => void;
    onUpdateRatio: (id: string, value: string) => void;
    onUpdateTimeSec: (id: string, value: string) => void;
    onUpdateAction: (id: string, value: string) => void;
    onGenerate?: (options: { timeRatio: number; timeSec?: number; keyframeId?: string; action?: string }) => void;
    onPreviewImageChange?: (url: string | null) => void;
}

export function KeyframeItem({
    frame,
    index,
    panelAction,
    videoModel,
    isGeneratingKeyframe,
    onRemove,
    onUpdateRatio,
    onUpdateTimeSec,
    onUpdateAction,
    onGenerate,
    onPreviewImageChange,
}: KeyframeItemProps) {
    const ratioLabel = Number.isFinite(frame.timeRatio)
        ? `${Math.round(frame.timeRatio * 100)}%`
        : "--";
    const timeLabel = Number.isFinite(frame.timeSec ?? NaN)
        ? `${frame.timeSec}s`
        : "--";

    return (
        <div className="rounded-lg border border-border/60 bg-background/70 p-2 shadow-sm hover:shadow transition-shadow">
            <div className="flex gap-2">
                {/* Left: Thumbnail */}
                <div className="w-28 shrink-0">
                    {frame.imageUrl ? (
                        <FrameDisplay
                            imageUrl={frame.imageUrl}
                            alt="Keyframe"
                            onPreview={onPreviewImageChange}
                            onRemove={() => onRemove(frame.id)}
                        />
                    ) : (
                        <div className="relative aspect-video rounded-md border border-dashed border-border/60 bg-muted/20 flex items-center justify-center">
                            <div className="text-[10px] text-muted-foreground/50">空帧</div>
                        </div>
                    )}
                </div>

                {/* Right: Two rows */}
                <div className="flex-1 flex flex-col gap-2">
                    {/* Row 1: Title + Controls + Buttons */}
                    <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-foreground">
                            关键帧 {index + 1}
                        </span>

                        <div className="flex items-center gap-1">
                            <label className="text-xs text-muted-foreground">比例</label>
                            <Input
                                type="number"
                                step="0.01"
                                min={0}
                                max={1}
                                value={Number.isFinite(frame.timeRatio) ? frame.timeRatio : ""}
                                onChange={(e) => onUpdateRatio(frame.id, e.target.value)}
                                placeholder="1"
                                className="h-7 w-16 text-xs bg-background border-border/50"
                            />
                        </div>

                        <div className="flex items-center gap-1">
                            <label className="text-xs text-muted-foreground">秒</label>
                            <Input
                                type="number"
                                step="0.1"
                                min={0}
                                value={Number.isFinite(frame.timeSec ?? NaN) ? frame.timeSec : ""}
                                onChange={(e) => onUpdateTimeSec(frame.id, e.target.value)}
                                placeholder="6"
                                className="h-7 w-16 text-xs bg-background border-border/50"
                            />
                        </div>

                        <div className="flex-1" />

                        {/* Buttons */}
                        {onGenerate && (
                            <KeyframeGenerator
                                onGenerate={() => onGenerate({
                                    timeRatio: frame.timeRatio,
                                    timeSec: frame.timeSec,
                                    keyframeId: frame.id,
                                    action: frame.action,
                                })}
                                isGenerating={!!isGeneratingKeyframe}
                                videoModel={videoModel}
                            />
                        )}
                        <button
                            type="button"
                            onClick={() => onRemove(frame.id)}
                            className="h-7 w-7 shrink-0 rounded-md border border-border/50 bg-background flex items-center justify-center text-muted-foreground hover:text-destructive hover:border-destructive/50 hover:bg-destructive/5 transition-colors"
                            title="移除关键帧"
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                        </button>
                    </div>

                    {/* Row 2: Action Input */}
                    <div>
                        <Input
                            value={frame.action || ""}
                            onChange={(e) => onUpdateAction(frame.id, e.target.value)}
                            placeholder={panelAction || "【全景镜头】天幕如铅块般阴沉压庄下，厚重的云层翻涌着冷硬的金属色"}
                            className="h-7 text-xs bg-background border-border/50"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
