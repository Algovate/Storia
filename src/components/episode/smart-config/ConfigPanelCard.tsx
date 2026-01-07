"use client";

import { useState } from "react";
import Image from "next/image";
import { Card, CardContent, Badge } from "@/components/ui";
import { CheckCircle2, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Panel } from "@/types/episode";
import { isContinuationChain } from "@/lib/panels/chain";
import { ParamComparisonGrid } from "./ParamComparisonGrid";
import { EndFrameRecommendation } from "./EndFrameRecommendation";

interface ConfigPanelCardProps {
    panel: Panel;
    previousPanel?: Panel | null;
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
    chainContext?: {
        isInChain: boolean;
        positionInChain: number;
        chainLength: number;
        chainHeadIndex?: number;
    } | null;
}

export function ConfigPanelCard({
    panel,
    previousPanel,
    config,
    currentBgmMood,
    isSelected,
    hasChanges,
    onToggle,
    chainContext,
}: ConfigPanelCardProps) {
    const [showReasoning, setShowReasoning] = useState(false);

    const currentConfig = {
        duration: panel.videoDuration || 5,
        cameraMotion: panel.cameraMotion || "static",
        transitionType: panel.transitionType || "cut",
    };

    return (
        <Card
            className={cn(
                "border transition-all cursor-pointer bg-background",
                isSelected
                    ? "border-primary bg-blue-50 dark:bg-blue-950 shadow-sm"
                    : "border-border hover:border-foreground/30",
                hasChanges && !isSelected && "border-orange-400 dark:border-orange-600"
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
                            <div className="h-5 w-5 rounded-full border-2 border-slate-400 dark:border-slate-500" />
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
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className="font-medium text-sm">#{panel.order + 1}</span>

                            {chainContext?.isInChain && (
                                <Badge variant="secondary" className="text-[10px] h-5 px-1.5 gap-1 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800">
                                    <span className="text-[9px]">🔗</span>
                                    {chainContext.positionInChain + 1}/{chainContext.chainLength}
                                </Badge>
                            )}

                            {hasChanges && (
                                <Badge variant="default" className="text-[10px] bg-orange-100 dark:bg-orange-900 text-orange-700 dark:text-orange-300 border border-orange-300 dark:border-orange-700">
                                    有变更
                                </Badge>
                            )}
                            {panel.durationLocked && (
                                <Badge variant="outline" className="text-[10px] text-foreground/70 border-border bg-background">
                                    锁定时长
                                </Badge>
                            )}
                        </div>

                        <p className="text-xs text-foreground/70 mb-2 line-clamp-1">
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

                        {/* End Frame Recommendation */}
                        <EndFrameRecommendation
                            show={!!config.useEndFrame}
                            duration={config.duration}
                            isExtension={isContinuationChain(panel, previousPanel || undefined)}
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
