"use client";

import { cn } from "@/lib/infra/utils";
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
    PENDING: "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-100 dark:border-blue-700/50",
    GENERATING: "bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-100 dark:border-amber-700/50",
    CHECKING: "bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border-sky-100 dark:border-sky-700/50",
    APPROVED: "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-100 dark:border-emerald-700/50",
    REJECTED: "bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 border-rose-100 dark:border-rose-700/50",
    FAILED: "bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 border-rose-100 dark:border-rose-700/50",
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
        if (value === null || value === undefined) return "text-muted-foreground dark:text-muted-foreground/90 bg-muted/30 dark:bg-muted/40 border-border/60 dark:border-border/50";
        if (Math.abs(value) < 2) return "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700/50";
        return value > 0
            ? "text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700/50"
            : "text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-700/50";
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
            <div className="px-3 pt-3 pb-2">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 text-[11px] font-semibold">
                            {panel.order + 1}
                        </div>
                        <div>
                            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">分镜详情</div>
                            <div className="text-sm font-semibold text-foreground truncate">{`分镜 ${panel.order + 1}`}</div>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {onCollapse && (
                            <button
                                type="button"
                                onClick={onCollapse}
                                className="h-7 w-7 rounded-full border border-border/60 bg-white dark:bg-background/80 text-muted-foreground hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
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
                <div className="px-3 pb-2">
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
