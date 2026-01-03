"use client";

import { useState } from "react";
import Image from "next/image";
import { Card, CardContent, Badge } from "@/components/ui";
import { CheckCircle2, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Panel } from "@/types/project";
import { ParamComparisonGrid } from "./ParamComparisonGrid";
import { EndFrameRecommendation } from "./EndFrameRecommendation";

interface ConfigPanelCardProps {
    panel: Panel;
    config: {
        duration: number;
        cameraMotion: string;
        transitionType: string;
        bgmMood: string;
        useEndFrame?: boolean;
        reasoning?: string;
    };
    currentBgmMood: string | null;
    isSelected: boolean;
    hasChanges: boolean;
    onToggle: () => void;
}

export function ConfigPanelCard({
    panel,
    config,
    currentBgmMood,
    isSelected,
    hasChanges,
    onToggle,
}: ConfigPanelCardProps) {
    const [showReasoning, setShowReasoning] = useState(false);

    const currentConfig = {
        duration: panel.videoDuration || 5,
        cameraMotion: panel.cameraMotion || "static",
        transitionType: panel.transitionType || "cut",
    };
    const durationDelta = config.duration - currentConfig.duration;
    const durationDeltaLabel = Math.abs(durationDelta) > 0.5
        ? `${durationDelta > 0 ? "+" : "-"}${Math.abs(durationDelta).toFixed(1)}s`
        : null;

    return (
        <Card
            className={cn(
                "border transition-all cursor-pointer",
                isSelected
                    ? "border-primary bg-primary/5 shadow-sm"
                    : "border-border hover:border-muted-foreground/30",
                hasChanges && !isSelected && "border-orange-500/30"
            )}
            onClick={onToggle}
        >
            <CardContent className="p-3">
                <div className="flex items-start gap-3">
                    {/* Checkbox */}
                    <div className="mt-1 shrink-0">
                        {isSelected ? (
                            <CheckCircle2 className="h-5 w-5 text-primary" />
                        ) : (
                            <div className="h-5 w-5 rounded-full border-2 border-muted-foreground/40" />
                        )}
                    </div>

                    {/* Thumbnail */}
                    {panel.imageUrl && (
                        <div className="relative w-14 h-14 shrink-0 rounded overflow-hidden bg-muted">
                            <Image
                                src={panel.imageUrl}
                                alt={`分镜 ${panel.order + 1}`}
                                fill
                                className="object-cover"
                                sizes="56px"
                            />
                        </div>
                    )}

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-sm">#{panel.order + 1}</span>
                            {hasChanges ? (
                                <Badge variant="default" className="text-[10px] bg-orange-500/20 text-orange-600 dark:text-orange-400 border-orange-500/30">
                                    有变更
                                </Badge>
                            ) : (
                                <Badge variant="secondary" className="text-[10px]">
                                    无变更
                                </Badge>
                            )}
                            {panel.durationLocked && (
                                <Badge variant="outline" className="text-[10px] text-muted-foreground border-border/60">
                                    锁定时长
                                </Badge>
                            )}
                        </div>

                        <p className="text-xs text-muted-foreground mb-2 line-clamp-1">
                            {panel.action}
                        </p>

                        {/* Parameter Grid */}
                        <ParamComparisonGrid
                            duration={{ old: currentConfig.duration, new: config.duration }}
                            cameraMotion={{ old: currentConfig.cameraMotion, new: config.cameraMotion }}
                            transitionType={{ old: currentConfig.transitionType, new: config.transitionType }}
                            bgmMood={{ old: currentBgmMood, new: config.bgmMood }}
                            compact={!hasChanges}
                        />
                        {durationDeltaLabel && (
                            <div className="mt-2 text-[10px] text-muted-foreground">
                                时长变化 {durationDeltaLabel}
                            </div>
                        )}

                        {/* End Frame Recommendation */}
                        <EndFrameRecommendation
                            show={!!config.useEndFrame}
                            duration={config.duration}
                            isExtension={!!panel.previousPanelId}
                        />

                        {/* Reasoning Toggle */}
                        {config.reasoning && (
                            <div className="mt-2">
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setShowReasoning(!showReasoning);
                                    }}
                                    className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                                >
                                    {showReasoning ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                                    <span>AI推理</span>
                                </button>
                                {showReasoning && (
                                    <div className="mt-1 p-2 bg-muted rounded text-[11px] text-foreground">
                                        {config.reasoning}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
