import { useState, useEffect, useMemo } from "react";
import { ChevronDown, ChevronRight, Sparkles, Plus } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { ShotTimelinePlan, ShotTimelinePhase } from "@/types/keyframes";
import { useShotTimelineStateSync } from "@/hooks/panels/useShotTimelineStateSync";
import { TimelinePhaseListItem } from "./shot-timeline-editor/TimelinePhaseListItem";

interface ShotTimelineSectionProps {
    panel: Panel;
    shotTimelinePlan?: ShotTimelinePlan | null;
    onPlanChange?: (plan: ShotTimelinePlan | null) => void;
}

export function ShotTimelineSection({
    panel,
    shotTimelinePlan,
    onPlanChange,
}: ShotTimelineSectionProps) {
    // Use custom hook for state synchronization
    const { plan, setPlan } = useShotTimelineStateSync({
        panel,
        shotTimelinePlan,
    });

    // Check if section has content (if we have a plan, even with 0 phases, we consider it initialized if it's not null)
    const hasContent = useMemo(() => !!plan, [plan]);

    // Auto-collapse if no content, otherwise expand (initial state only)
    const [isExpanded, setIsExpanded] = useState(false);

    // Expand when content appears for the first time
    useEffect(() => {
        if (hasContent && !isExpanded) {
            setIsExpanded(true);
        }
    }, [hasContent]);

    const handleAddPhase = () => {
        const currentPhases = plan?.phases || [];
        const lastPhase = currentPhases[currentPhases.length - 1];

        let newStartTime = 0;
        if (lastPhase) {
            newStartTime = lastPhase.endTime;
        }

        const newPhase: ShotTimelinePhase = {
            startTime: newStartTime,
            endTime: newStartTime + 2.0, // Default 2s duration
            label: `Phase ${currentPhases.length + 1}`,
            sceneDescription: "新镜头的画面描述...",
            action: "",
            description: "",
            cameraInfo: "Static",
            purpose: "",
            dialogue: null,
            narration: null,
        };

        const newPlan: ShotTimelinePlan = {
            phaseCount: (plan?.phaseCount || 0) + 1,
            phases: [...currentPhases, newPhase],
            reasoning: plan?.reasoning,
        };

        setPlan(newPlan);
        onPlanChange?.(newPlan);
    };

    const handleUpdatePhase = (index: number, updates: Partial<ShotTimelinePhase>) => {
        if (!plan) return;

        const newPhases = [...plan.phases];
        newPhases[index] = { ...newPhases[index], ...updates };

        // Recalculate timing if duration changed
        // This is a simplified logic, ideally we might want to shift subsequent phases
        // For now, let's keep it simple: just update the specific phase

        const newPlan = { ...plan, phases: newPhases };
        setPlan(newPlan);
        onPlanChange?.(newPlan);
    };

    const handleRemovePhase = (index: number) => {
        if (!plan) return;

        const newPhases = plan.phases.filter((_, i) => i !== index);
        const newPlan = {
            ...plan,
            phases: newPhases,
            phaseCount: newPhases.length
        };
        setPlan(newPlan);
        onPlanChange?.(newPlan);
    };

    // Initialize an empty plan if none exists but user wants to add shots
    const handleInitializePlan = () => {
        const newPlan: ShotTimelinePlan = {
            phaseCount: 0,
            phases: [],
            reasoning: "User created plan",
        };
        setPlan(newPlan);
        handleAddPhase(); // Add the first shot immediately
        // handleAddPhase will trigger setPlan and onPlanChange
    };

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

                {/* Add Shot Button in Header (visible when expanded) */}
                {isExpanded && plan && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            handleAddPhase();
                        }}
                        className="h-5 w-5 rounded flex items-center justify-center hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                        title="添加镜头"
                    >
                        <Plus className="h-3.5 w-3.5" />
                    </button>
                )}
            </div>

            {isExpanded && (
                <div className="px-3 pb-3 pt-2 space-y-2.5 bg-background">
                    {plan ? (
                        <div className="space-y-2">
                            <div className="rounded-md bg-muted/5 divide-y divide-border/30 border">
                                <div className="max-h-[360px] overflow-y-auto scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
                                    {plan.phases?.length > 0 ? (
                                        plan.phases.map((phase, index) => (
                                            <TimelinePhaseListItem
                                                key={index}
                                                phase={phase}
                                                index={index}
                                                onUpdate={(updates) => handleUpdatePhase(index, updates)}
                                                onRemove={() => handleRemovePhase(index)}
                                            />
                                        ))
                                    ) : (
                                        <div className="py-8 text-center text-muted-foreground/50 text-[10px]">
                                            暂无镜头，点击上方 &quot;+&quot; 添加
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-6 px-3 text-center border-2 border-dashed rounded-lg border-muted-foreground/20 bg-muted/5">
                            <Sparkles className="h-6 w-6 text-muted-foreground/30 mb-1.5" />
                            <p className="text-[10px] text-muted-foreground">暂无多镜头叙事计划</p>
                            <button
                                onClick={handleInitializePlan}
                                className="mt-3 text-[10px] bg-primary/10 hover:bg-primary/20 text-primary px-3 py-1.5 rounded-md transition-colors font-medium flex items-center gap-1.5"
                            >
                                <Plus className="h-3 w-3" />
                                创建计划 (手动)
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
