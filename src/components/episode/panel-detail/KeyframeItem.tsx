import { Input } from "@/components/ui";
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
        <div
            className="rounded-xl border bg-background/80 p-3 shadow-sm animate-slide-up"
        >
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="font-medium text-foreground">关键帧 {index + 1}</span>
                <div className="flex items-center gap-2">
                    <span className="rounded-full border border-border/60 bg-background px-2 py-0.5">
                        {ratioLabel}
                    </span>
                    <span className="rounded-full border border-border/60 bg-background px-2 py-0.5">
                        {timeLabel}
                    </span>
                    <button
                        type="button"
                        onClick={() => onRemove(frame.id)}
                        className="rounded-full border border-border/60 bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition hover:text-foreground"
                    >
                        移除
                    </button>
                </div>
            </div>

            <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-start">
                <div className="w-full max-w-[220px] shrink-0">
                    {frame.imageUrl ? (
                        <FrameDisplay
                            imageUrl={frame.imageUrl}
                            alt="Keyframe"
                            onPreview={onPreviewImageChange}
                            onRemove={() => onRemove(frame.id)}
                        />
                    ) : (
                        <div className="relative aspect-video rounded-xl border border-dashed border-border/70 bg-muted/30 flex items-center justify-center text-[11px] text-muted-foreground">
                            空帧
                        </div>
                    )}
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
                            onChange={(e) => onUpdateRatio(frame.id, e.target.value)}
                            className="h-8 text-xs bg-background/80"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] text-muted-foreground">秒</label>
                        <Input
                            type="number"
                            step="0.1"
                            min={0}
                            value={Number.isFinite(frame.timeSec ?? NaN) ? frame.timeSec : ""}
                            onChange={(e) => onUpdateTimeSec(frame.id, e.target.value)}
                            className="h-8 text-xs bg-background/80"
                        />
                    </div>
                    <div className="col-span-2 space-y-1">
                        <label className="text-[10px] text-muted-foreground">提示词 (Action)</label>
                        <Input
                            value={frame.action || ""}
                            onChange={(e) => onUpdateAction(frame.id, e.target.value)}
                            placeholder={panelAction}
                            className="h-8 text-xs bg-background/80"
                        />
                    </div>
                    {onGenerate && (
                        <div className="col-span-2">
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
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
