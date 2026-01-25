import { Input, Textarea } from "@/components/ui";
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
    onUpdateLabel?: (id: string, value: string) => void;
    onGenerate?: (options: { timeRatio: number; timeSec?: number; keyframeId?: string; action?: string }) => void;
    onOpenImageLightbox?: (url: string, title: string) => void;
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
    onUpdateLabel,
    onGenerate,
    onOpenImageLightbox,
}: KeyframeItemProps) {
    return (
        <div className="rounded-md border border-border/60 bg-background/50 overflow-hidden shadow-sm hover:shadow-md transition-all">
            <div className="flex gap-3 p-2.5">
                {/* Left: Larger Thumbnail with Overlay Buttons */}
                <div 
                    className="relative group shrink-0 cursor-pointer"
                    onClick={() => frame.imageUrl && onOpenImageLightbox?.(frame.imageUrl, `关键帧 ${frame.label || index + 1}`)}
                >
                    <div className="w-40">
                        {frame.imageUrl ? (
                            <FrameDisplay
                                imageUrl={frame.imageUrl}
                                alt={`Keyframe ${index + 1}`}
                            />
                        ) : (
                            <div className="relative aspect-video rounded-md border-2 border-dashed border-border/40 bg-muted/10 flex items-center justify-center">
                                <div className="text-xs text-muted-foreground/60 font-medium">空帧</div>
                            </div>
                        )}
                    </div>

                    {/* Overlay Buttons on Hover */}
                    <div className="absolute bottom-1.5 left-1.5 right-1.5 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {onGenerate && (
                            <div className="flex-1">
                                <KeyframeGenerator
                                    onGenerate={() => onGenerate({
                                        timeRatio: frame.timeRatio,
                                        timeSec: frame.timeSec,
                                        keyframeId: frame.id,
                                        action: frame.action,
                                    })}
                                    isGenerating={!!isGeneratingKeyframe}
                                    videoModel={videoModel}
                                    isEndFrame={(frame.timeRatio ?? 0) >= 0.999}
                                />
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={() => onRemove(frame.id)}
                            className="h-7 px-2 rounded bg-destructive/95 hover:bg-destructive text-destructive-foreground text-xs font-medium transition-colors flex items-center justify-center gap-1 shadow-sm"
                            title="移除关键帧"
                        >
                            <Trash2 className="h-3 w-3" />
                        </button>
                    </div>
                </div>

                {/* Right: Compact Controls + Prominent Action */}
                <div className="flex-1 flex flex-col gap-2.5 min-w-0">
                    {/* Top Row: Editable Label + Compact Inputs */}
                    <div className="flex items-center gap-2.5">
                        <Input
                            value={frame.label || ""}
                            onChange={(e) => onUpdateLabel?.(frame.id, e.target.value)}
                            placeholder={`关键帧 ${index + 1}`}
                            className="h-7 w-32 text-sm font-medium px-2 bg-background/50 border-border/50"
                        />
                        <div className="flex items-center gap-1.5">
                            <Input
                                type="number"
                                step="1"
                                min={0}
                                max={100}
                                value={Number.isFinite(frame.timeRatio) ? Math.round(frame.timeRatio * 100) : ""}
                                onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    if (!isNaN(val)) {
                                        onUpdateRatio(frame.id, (val / 100).toString());
                                    } else {
                                        onUpdateRatio(frame.id, "");
                                    }
                                }}
                                placeholder="50"
                                className="h-7 w-16 text-xs px-2 bg-muted/30"
                            />
                            <span className="text-xs text-muted-foreground">%</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <Input
                                type="number"
                                step="0.1"
                                min={0}
                                value={Number.isFinite(frame.timeSec ?? NaN) ? frame.timeSec : ""}
                                onChange={(e) => onUpdateTimeSec(frame.id, e.target.value)}
                                placeholder="6"
                                className="h-7 w-16 text-xs px-2 bg-muted/30"
                            />
                            <span className="text-xs text-muted-foreground">秒</span>
                        </div>
                    </div>

                    {/* Bottom: Prominent Action Textarea */}
                    <div className="flex-1">
                        <Textarea
                            value={frame.action || ""}
                            onChange={(e) => onUpdateAction(frame.id, e.target.value)}
                            placeholder={panelAction || "【全景镜头】天幕如铅块般阴沉压庄下，厚重的云层翻涌着冷硬的金属色"}
                            className="min-h-[72px] text-sm leading-relaxed bg-muted/20 border-border/50 resize-none"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
