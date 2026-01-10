"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type WorkflowStage = "create" | "plan" | "breakdown" | "production";

interface StoryWorkflowIndicatorProps {
    currentStage: WorkflowStage;
    onStageChange?: (stage: WorkflowStage) => void;
    completedStages?: WorkflowStage[];
}

const STAGES = [
    { id: "create" as const, label: "故事创作", order: 1 },
    { id: "plan" as const, label: "节拍规划", order: 2 },
    { id: "breakdown" as const, label: "场景分镜", order: 3 },
    { id: "production" as const, label: "制作", order: 4 },
] as const;

export function StoryWorkflowIndicator({
    currentStage,
    onStageChange,
    completedStages = [],
}: StoryWorkflowIndicatorProps) {
    const currentOrder = STAGES.find((s) => s.id === currentStage)?.order ?? 1;

    return (
        <div className="flex items-center gap-2 px-4 py-3 border-b bg-muted/5">
            {STAGES.map((stage, index) => {
                const isCompleted = completedStages.includes(stage.id);
                const isCurrent = stage.id === currentStage;
                const isClickable = stage.order <= currentOrder || isCompleted;

                return (
                    <div key={stage.id} className="flex items-center gap-2">
                        <button
                            onClick={() => isClickable && onStageChange?.(stage.id)}
                            disabled={!isClickable}
                            className={cn(
                                "flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all",
                                "text-sm font-medium",
                                isCurrent && "bg-purple-500/20 text-purple-400 ring-1 ring-purple-500/50",
                                isCompleted && !isCurrent && "text-green-400 hover:bg-green-500/10",
                                !isCurrent && !isCompleted && isClickable && "text-muted-foreground hover:bg-muted/50",
                                !isClickable && "text-muted-foreground/40 cursor-not-allowed"
                            )}
                        >
                            <span
                                className={cn(
                                    "flex items-center justify-center w-5 h-5 rounded-full text-xs",
                                    isCurrent && "bg-purple-500 text-white",
                                    isCompleted && !isCurrent && "bg-green-500 text-white",
                                    !isCurrent && !isCompleted && "bg-muted text-muted-foreground"
                                )}
                            >
                                {isCompleted ? <Check className="w-3 h-3" /> : stage.order}
                            </span>
                            <span>{stage.label}</span>
                        </button>

                        {index < STAGES.length - 1 && (
                            <svg
                                className="w-4 h-4 text-muted-foreground/30"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
