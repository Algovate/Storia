import { useState, useEffect, useMemo } from "react";
import { ChevronDown, ChevronRight, Sparkles, Clock, Camera, Mic, Clapperboard, Maximize2 } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { ShotTimelinePlan, ShotTimelinePhase } from "@/types/keyframes";
import { useShotTimelineStateSync } from "@/hooks/panels/useShotTimelineStateSync";

interface ShotTimelineSectionProps {
    panel: Panel;
    shotTimelinePlan?: ShotTimelinePlan | null;
}

export function ShotTimelineSection({
    panel,
    shotTimelinePlan,
}: ShotTimelineSectionProps) {
    // Use custom hook for state synchronization
    const { plan } = useShotTimelineStateSync({
        panel,
        shotTimelinePlan,
    });

    // Check if section has content
    const hasContent = useMemo(() => !!plan, [plan]);

    // Auto-collapse if no content, otherwise expand
    const [isExpanded, setIsExpanded] = useState(hasContent);
    
    useEffect(() => {
        setIsExpanded(hasContent);
    }, [hasContent]);

    return (
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm overflow-hidden">
            {/* Header */}
            <div
                className="flex items-center justify-between px-3 py-1.5 bg-muted/30 cursor-pointer select-none border-b border-border/40 hover:bg-muted/50 transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-center gap-1.5">
                    {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                    ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                    <span className="text-xs font-semibold">多镜头叙事</span>
                    {plan && (
                        <span className="text-[9px] bg-primary/10 text-primary px-1 py-0.5 rounded-full font-medium">
                            {plan.phases?.length || 0} 镜头
                        </span>
                    )}
                </div>
            </div>

            {isExpanded && (
                <div className="px-3 pb-3 pt-2 space-y-2.5 bg-background">
                    {plan ? (
                        <div className="border rounded-md bg-muted/5 divide-y divide-border/30">
                            <div className="max-h-[280px] overflow-y-auto scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
                                {plan.phases?.map((phase, index) => (
                                    <TimelinePhaseListItem
                                        key={index}
                                        phase={phase}
                                        index={index}
                                    />
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-6 px-3 text-center border-2 border-dashed rounded-lg border-muted-foreground/20 bg-muted/5">
                            <Sparkles className="h-6 w-6 text-muted-foreground/30 mb-1.5" />
                            <p className="text-[10px] text-muted-foreground">暂无多镜头叙事计划</p>
                            <p className="text-[9px] text-muted-foreground/70 mt-1.5">计划将在批量生成时自动创建</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

/**
 * Timeline Phase List Item (List View)
 */
function TimelinePhaseListItem({ phase, index }: { phase: ShotTimelinePhase; index: number }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const duration = phase.endTime - phase.startTime;
    const label = phase.label.replace(new RegExp(`^(Phase|C|c)\\s*\\d+\\s*[-:${String.fromCharCode(0xFF1A)}]?\\s*`, 'i'), '') || phase.label;

    return (
        <div className="bg-background">
            {/* List Item Header */}
            <div
                className="flex items-center gap-2 px-2.5 py-1.5 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                {/* Phase Number */}
                <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-semibold text-muted-foreground/70 w-8">
                        C{String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="flex items-center gap-0.5 text-[9px] text-muted-foreground/60 font-mono">
                        <Clock className="h-2.5 w-2.5" />
                        <span>{phase.startTime.toFixed(1)}s</span>
                    </div>
                </div>

                {/* Title */}
                <div className="flex-1 min-w-0">
                    <h4 className="text-[10px] font-semibold text-foreground leading-tight truncate">
                        {label}
                    </h4>
                    {!isExpanded && (
                        <p className="text-[9px] text-muted-foreground/70 truncate mt-0.5">
                            {phase.sceneDescription || phase.action || "..."}
                        </p>
                    )}
                </div>

                {/* Duration & Chevron */}
                <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[9px] text-muted-foreground/60 font-mono">
                        {duration.toFixed(1)}s
                    </span>
                    <ChevronDown className={`h-3 w-3 text-muted-foreground/40 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
                </div>
            </div>

            {/* Expanded Content */}
            {isExpanded && (
                <div className="px-2.5 pb-2.5 pt-1 space-y-2 bg-muted/20 border-t border-border/30">
                    {/* Time Range */}
                    <div className="flex items-center gap-1.5 text-[9px] text-muted-foreground/70">
                        <span className="font-mono">{phase.startTime.toFixed(1)}s</span>
                        <span>→</span>
                        <span className="font-mono">{phase.endTime.toFixed(1)}s</span>
                        <span className="text-muted-foreground/50">({duration.toFixed(1)}s)</span>
                    </div>

                    {/* Content Sections */}
                    <div className="space-y-1.5">
                        {/* Scene */}
                        {phase.sceneDescription && (
                            <div>
                                <div className="flex items-center gap-1 text-[9px] font-medium text-muted-foreground/80 mb-0.5">
                                    <Maximize2 className="h-2.5 w-2.5" />
                                    <span>画面</span>
                                </div>
                                <p className="text-[9px] text-foreground/80 leading-relaxed pl-4">
                                    {phase.sceneDescription}
                                </p>
                            </div>
                        )}

                        {/* Action */}
                        {phase.action && (
                            <div>
                                <div className="flex items-center gap-1 text-[9px] font-medium text-muted-foreground/80 mb-0.5">
                                    <Clapperboard className="h-2.5 w-2.5" />
                                    <span>动作</span>
                                </div>
                                <p className="text-[9px] text-foreground/80 leading-relaxed pl-4">
                                    {phase.action}
                                </p>
                            </div>
                        )}

                        {/* Camera */}
                        {phase.cameraInfo && (
                            <div>
                                <div className="flex items-center gap-1 text-[9px] font-medium text-muted-foreground/80 mb-0.5">
                                    <Camera className="h-2.5 w-2.5" />
                                    <span>运镜</span>
                                </div>
                                <div className="pl-4">
                                    <span className="inline-block px-1.5 py-0.5 bg-muted/30 rounded border border-border/40 text-[9px] text-foreground/70">
                                        {phase.cameraInfo}
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Dialogue */}
                        {(phase.dialogue || phase.narration) && (
                            <div>
                                <div className="flex items-center gap-1 text-[9px] font-medium text-muted-foreground/80 mb-0.5">
                                    <Mic className="h-2.5 w-2.5" />
                                    <span>台词</span>
                                </div>
                                <div className="pl-4 space-y-0.5">
                                    {phase.dialogue && (
                                        <p className="text-[9px] italic text-foreground/70">
                                            &ldquo;{phase.dialogue}&rdquo;
                                        </p>
                                    )}
                                    {phase.narration && (
                                        <p className="text-[9px] italic text-muted-foreground/60">
                                            (旁白) {phase.narration}
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
