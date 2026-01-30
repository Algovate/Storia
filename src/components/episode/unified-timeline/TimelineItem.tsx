// import { useRef } from "react";
import Image from "next/image";
import {
    Music,
    Video,
    Check,
    AlertCircle,
    Loader2,
    XCircle,
    CheckSquare,
    Square,
    Link
} from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { Panel } from "@/types/episode";
import { willTriggerChainGeneration, getChainGenerationTooltip } from "@/lib/video/modelCapabilities";
import { resolvePanelAudioUrl } from "@/lib/panels/audioUtils";
import { formatTime } from "@/lib/config/timeline";

interface TimelineItemProps {
    panel: Panel;
    index: number;
    isSelected: boolean;
    isGenerating?: boolean;
    isRegenerating?: boolean;
    isBatchMode?: boolean;
    isBatchSelected?: boolean;
    onSelect: () => void;
    onToggleSelect?: (e: React.MouseEvent) => void;
    onDoubleClick?: () => void; // For switching panel in batch mode
    // Drag & Drop
    draggable?: boolean;
    onDragStart?: () => void;
    onDragOver?: (e: React.DragEvent) => void;
    onDragEnd?: () => void;
    onDrop?: (e: React.DragEvent) => void;
    dragRef?: React.RefObject<HTMLDivElement | null>;
    width?: number;
    videoModel?: string;
}

export function TimelineItem({
    panel,
    index,
    isSelected,
    isGenerating,
    isRegenerating,
    isBatchMode,
    isBatchSelected,
    onSelect,
    onToggleSelect,
    onDoubleClick,
    draggable,
    onDragStart,
    onDragOver,
    onDragEnd,
    onDrop,
    dragRef,
    width,
    videoModel,
}: TimelineItemProps) {
    const hasImage = !!panel.imageUrl;
    const hasAudio = !!resolvePanelAudioUrl(panel);
    const hasVideo = !!panel.videoUrl;
    const isPending = !hasImage && !isRegenerating;

    // Status checking
    const isApproved = panel.status === "APPROVED";
    const isRejected = panel.status === "REJECTED" || panel.status === "FAILED";
    const isProcessing = panel.status === "GENERATING" || panel.status === "CHECKING";
    const isCompleted = hasImage && hasAudio && hasVideo && isApproved;

    // Chain generation check
    const willChain = videoModel ? willTriggerChainGeneration(panel, videoModel) : false;

    const targetDuration = panel.targetVideoDuration ?? null;
    const actualDuration = panel.videoDuration ?? null;
    const hasTarget = typeof targetDuration === "number" && targetDuration > 0;
    const hasActual = typeof actualDuration === "number" && actualDuration > 0;
    const durationDelta = hasTarget && hasActual ? actualDuration - targetDuration : null;
    const showDelta = durationDelta !== null && Math.abs(durationDelta) >= 0.2;
    const actualBadgeTone = showDelta
        ? durationDelta > 0
            ? "bg-amber-600/85 text-white"
            : "bg-sky-600/85 text-white"
        : "bg-black/50 text-white/90";
    const formatDuration = (value: number | null, fallback: string) => (
        value !== null && Number.isFinite(value) ? formatTime(value) : fallback
    );

    return (
        <div
            ref={dragRef}
            draggable={draggable}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
            onDrop={onDrop}
            onClick={(e) => {
                if (isBatchMode && onToggleSelect) {
                    onToggleSelect(e);
                } else {
                    onSelect();
                }
            }}
            onDoubleClick={(e) => {
                // In batch mode, double-click switches to the panel
                if (isBatchMode && onDoubleClick) {
                    e.stopPropagation();
                    onDoubleClick();
                }
            }}
            className={cn(
                "relative flex-shrink-0 group cursor-pointer transition-all duration-300 ease-out rounded-xl",
                draggable && "cursor-grab active:cursor-grabbing",
                isSelected ? "scale-105 z-10" : "hover:scale-103 hover:-translate-y-1"
            )}
            style={width ? { width } : undefined}
        >
            {/* Main Card Container */}
            <div
                className={cn(
                    "relative w-full h-20 rounded-xl overflow-hidden transition-all duration-300",
                    "border shadow-sm",
                    // Selection State
                    isSelected
                        ? "border-primary shadow-lg shadow-primary/20 ring-2 ring-primary/20 ring-offset-1 ring-offset-background"
                        : "border-transparent hover:border-border/50 hover:shadow-md",
                    // Pending/Empty State
                    isPending && "bg-muted/30 border-dashed border-muted-foreground/20",
                    // Status-based borders (override transparent if not selected)
                    !isSelected && isProcessing && "border-blue-500/50 shadow-blue-500/10",
                    !isSelected && isApproved && "border-green-500/30",
                    !isSelected && isRejected && "border-red-500/70 ring-1 ring-red-500/40"
                )}
            >
                <div className="absolute right-0.5 top-0.5 z-10 flex flex-col items-end gap-0.5">
                    <div
                        className="px-0.5 py-0.5 rounded text-[8px] font-semibold font-mono bg-black/50 text-white/90 backdrop-blur-sm"
                        title="目标时长"
                    >
                        T {formatDuration(targetDuration, "auto")}
                    </div>
                    <div
                        className={cn(
                            "px-0.5 py-0.5 rounded text-[8px] font-semibold font-mono backdrop-blur-sm",
                            actualBadgeTone
                        )}
                        title="实际时长"
                    >
                        A {formatDuration(actualDuration, "--")}
                    </div>
                    {showDelta && (
                        <div
                            className="px-0.5 py-0.5 rounded text-[8px] font-semibold font-mono bg-black/60 text-white/90 backdrop-blur-sm"
                            title="实际 - 目标"
                        >
                            Δ {durationDelta > 0 ? "+" : ""}{durationDelta.toFixed(1)}s
                        </div>
                    )}
                </div>

                {/* Image Content */}
                {hasImage ? (
                    <div className="relative w-full h-full bg-muted">
                        <Image
                            src={panel.imageUrl || ""}
                            alt={`Panel ${panel.order + 1}`}
                            fill
                            className={cn(
                                "object-cover transition-transform duration-500",
                                isSelected ? "scale-110" : "group-hover:scale-105"
                                ,
                                "group-hover:saturate-125 group-hover:brightness-110"
                            )}
                            sizes={width ? `${Math.ceil(width)}px` : "80px"}
                            priority={isSelected || index < 5}
                        />
                        {/* Gradient Overlay for Text Visibility */}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60 group-hover:opacity-75 transition-opacity rounded-xl" />
                        <div className="pointer-events-none absolute inset-0 rounded-xl border border-transparent transition-all group-hover:border-white/60 group-hover:shadow-[0_0_0_4px_rgba(255,255,255,0.35)]" />
                    </div>
                ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-muted/20">
                        {isRegenerating || (isGenerating && isPending) ? (
                            <div className="flex flex-col items-center gap-0.5">
                                <Loader2 className="h-3 w-3 animate-spin text-primary" />
                                <span className="text-[8px] text-muted-foreground">生成中...</span>
                            </div>
                        ) : (
                            <AlertCircle className="h-3 w-3 text-muted-foreground/30" />
                        )}
                    </div>
                )}

                {/* Batch Selection Checkbox */}
                {isBatchMode && (
                    <div className="absolute inset-0 bg-black/10 backdrop-blur-[1px] z-20 flex items-center justify-center group-hover:bg-black/20 transition-colors">
                        <div className={cn(
                            "h-5 w-5 rounded-full flex items-center justify-center transition-all transform duration-200",
                            isBatchSelected
                                ? "bg-primary text-primary-foreground scale-110 shadow-lg"
                                : "bg-background/90 dark:bg-background/80 text-muted-foreground hover:scale-110"
                        )}>
                            {isBatchSelected ? (
                                <CheckSquare className="h-2.5 w-2.5" />
                            ) : (
                                <Square className="h-2.5 w-2.5" />
                            )}
                        </div>
                    </div>
                )}

                {/* Hover Hint for dragging */}
                {draggable && !isSelected && (
                    <div className="pointer-events-none absolute left-0.5 top-0.5 px-1 py-0.5 rounded-full bg-black/50 text-white text-[8px] font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                        拖动调整
                    </div>
                )}

                {/* Bottom Compact Meta Row */}
                <div className="absolute bottom-0.5 left-0.5 right-0.5 flex items-end justify-between gap-0.5">
                    <div className="flex items-center gap-0.5">
                        <div className={cn(
                            "px-0.5 py-0.5 rounded text-[8px] font-bold font-mono shadow-sm backdrop-blur-md transition-colors leading-none",
                            isSelected ? "bg-primary text-primary-foreground" : "bg-black/40 text-white/90"
                        )}>
                            #{panel.order + 1}
                        </div>
                        {willChain && (
                            <div
                                className="h-3 w-3 rounded-full bg-cyan-600/90 flex items-center justify-center shadow-sm border border-white/20"
                                title={videoModel ? getChainGenerationTooltip(panel, videoModel) : "分段生成链"}
                            >
                                <Link className="h-1.5 w-1.5 text-white" />
                            </div>
                        )}
                    </div>

                    <div className="flex flex-col items-center gap-0.5">
                        {isRejected && (
                            <div className="px-0.5 py-0.5 rounded bg-destructive/90 text-[8px] font-bold text-white shadow-sm" title="生成失败">
                                失败
                            </div>
                        )}
                        {isProcessing && (
                            <div className="h-3 w-3 rounded-full bg-blue-500/90 flex items-center justify-center shadow-sm animate-pulse border border-white/20" title="正在处理中...">
                                <Loader2 className="h-1.5 w-1.5 text-white animate-spin" />
                            </div>
                        )}

                        {(hasAudio || hasVideo) && (
                            <div className="flex flex-col items-center gap-0.5 bg-black/40 backdrop-blur-md rounded-full p-[1px] border border-white/10">
                                {hasAudio && (
                                    <div className="h-2.5 w-2.5 rounded-full bg-purple-500/80 flex items-center justify-center" title="已生成配音">
                                        <Music className="h-1 w-1 text-white" />
                                    </div>
                                )}
                                {hasVideo && (
                                    <div className="h-2.5 w-2.5 rounded-full bg-emerald-500/80 flex items-center justify-center" title="已生成视频">
                                        <Video className="h-1 w-1 text-white" />
                                    </div>
                                )}
                            </div>
                        )}

                        {isCompleted && !isProcessing && (
                            <div className="h-3 w-3 rounded-full bg-green-500 flex items-center justify-center shadow-sm border border-white/20" title="已完成">
                                <Check className="h-1.5 w-1.5 text-white" />
                            </div>
                        )}
                        {isRejected && (
                            <div className="h-3 w-3 rounded-full bg-destructive flex items-center justify-center shadow-sm border border-white/20" title="生成失败">
                                <XCircle className="h-1.5 w-1.5 text-white" />
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Active Indicator (Bottom Glow) */}
            {isSelected && (
                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-8 h-1 bg-primary/50 blur-sm rounded-full" />
            )}
        </div>
    );
}
