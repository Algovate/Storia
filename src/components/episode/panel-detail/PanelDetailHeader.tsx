"use client";

import { cn } from "@/lib/utils";
import { ChevronRight, AlertTriangle } from "lucide-react";
import type { Panel, SoundDesignSpec } from "@/types/episode";
import { formatTime } from "@/lib/config/timeline";
import { resolvePanelAudioUrl } from "@/lib/panels/audioUtils";

interface PanelDetailHeaderProps {
    panel: Panel;
    soundDesignSpec: SoundDesignSpec;
    onCollapse?: () => void;
    currentTotalDuration?: number;
    recommendedTotalDuration?: number | null;
    targetDuration?: number | null;
}

const PANEL_STATUS_LABELS: Record<string, string> = {
    PENDING: "待生成",
    GENERATING: "生成中",
    CHECKING: "校验中",
    APPROVED: "已通过",
    REJECTED: "已驳回",
    FAILED: "已失败",
};

const PANEL_STATUS_STYLES: Record<string, string> = {
    PENDING: "bg-blue-50 text-blue-700 border-blue-100",
    GENERATING: "bg-amber-50 text-amber-700 border-amber-100",
    CHECKING: "bg-sky-50 text-sky-700 border-sky-100",
    APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-100",
    REJECTED: "bg-rose-50 text-rose-700 border-rose-100",
    FAILED: "bg-rose-50 text-rose-700 border-rose-100",
};

export function PanelDetailHeader({
    panel,
    soundDesignSpec,
    onCollapse,
    currentTotalDuration,
    recommendedTotalDuration,
    targetDuration,
}: PanelDetailHeaderProps) {
    const hasImage = !!panel.imageUrl;
    const hasAudio = !!resolvePanelAudioUrl(panel);
    const hasVideo = !!panel.videoUrl;

    const statusLabel = PANEL_STATUS_LABELS[panel.status] ?? panel.status;
    const statusStyle = PANEL_STATUS_STYLES[panel.status] ?? "bg-muted text-muted-foreground border-muted";

    const formatDeltaLabel = (value: number | null | undefined) => {
        if (value === null || value === undefined) return "-";
        if (Math.abs(value) < 0.5) return "对齐";
        return `${value > 0 ? "+" : "-"}${formatTime(Math.abs(value))}`;
    };

    const getDeltaBadgeClass = (value: number | null | undefined) => {
        if (value === null || value === undefined) return "text-muted-foreground bg-muted/30 border-border/60";
        if (Math.abs(value) < 2) return "text-emerald-700 bg-emerald-50 border-emerald-200";
        return value > 0
            ? "text-red-700 bg-red-50 border-red-200"
            : "text-amber-700 bg-amber-50 border-amber-200";
    };

    const getDeltaBarClass = (value: number | null | undefined) => {
        if (value === null || value === undefined) return "bg-muted-foreground/40";
        if (Math.abs(value) < 2) return "bg-emerald-500";
        return value > 0 ? "bg-red-500" : "bg-amber-500";
    };

    const recommendedDelta = targetDuration !== null && targetDuration !== undefined && recommendedTotalDuration !== null && recommendedTotalDuration !== undefined
        ? recommendedTotalDuration - targetDuration
        : null;

    return (
        <>
            <div className="px-2 pt-2 pb-1">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[10px] text-muted-foreground">分镜</span>
                        <span className="text-[13px] font-semibold leading-none">#{panel.order + 1}</span>
                        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground ml-1.5">
                            <span className={cn("h-1.5 w-1.5 rounded-full", hasImage ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                            图像
                            <span className={cn("h-1.5 w-1.5 rounded-full", hasAudio ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                            配音
                            <span className={cn("h-1.5 w-1.5 rounded-full", (soundDesignSpec.bgm?.trackId || soundDesignSpec.soundEffects?.some(s => s.trackId)) ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                            音效
                            <span className={cn("h-1.5 w-1.5 rounded-full", hasVideo ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                            视频
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {onCollapse && (
                            <button
                                type="button"
                                onClick={onCollapse}
                                className="h-7 w-7 rounded-md border border-border/60 bg-background/70 text-muted-foreground hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                                aria-label="收起分镜详情"
                                title="收起分镜详情"
                            >
                                <ChevronRight className="h-4 w-4" />
                            </button>
                        )}
                        <span className={cn("text-[10px] font-medium px-2 py-0.5 rounded-full border", statusStyle)}>
                            {statusLabel}
                        </span>
                    </div>
                </div>
            </div>
            {(recommendedTotalDuration !== null || recommendedDelta !== null) && (
                <div className="px-2 pb-1">
                    <div className="flex flex-wrap items-center gap-1 text-[10px]">
                        {recommendedDelta !== null && (
                            <span className={cn("px-2 py-0.5 rounded-full border flex items-center gap-1", getDeltaBadgeClass(recommendedDelta))}>
                                <span className={cn("h-3 w-0.5 rounded-full", getDeltaBarClass(recommendedDelta))} />
                                <AlertTriangle className="h-3 w-3" />
                                应用后偏差 {formatDeltaLabel(recommendedDelta)}
                            </span>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
