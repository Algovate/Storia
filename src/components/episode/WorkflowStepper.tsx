"use client";

import { EpisodeStatus } from "@prisma/client";
import { EPISODE_STATUS_CONFIG } from "@/lib/config/constants";
import { cn } from "@/lib/infra/utils";
import { Check } from "lucide-react";

interface WorkflowStepperProps {
    currentStatus: EpisodeStatus;
    className?: string;
}

const WORKFLOW_STEPS: EpisodeStatus[] = [
    "INIT",
    "STORY_READY",
    "REF_READY",
    "GENERATING",
    "VERIFYING",
    "DONE",
];

export function WorkflowStepper({ currentStatus, className }: WorkflowStepperProps) {
    const currentIndex = WORKFLOW_STEPS.indexOf(currentStatus);

    return (
        <div className={cn("w-full", className)}>
            <div className="flex items-center justify-between">
                {WORKFLOW_STEPS.map((status, index) => {
                    const config = EPISODE_STATUS_CONFIG[status];
                    const isCompleted = index < currentIndex;
                    const isCurrent = index === currentIndex;
                    const isLast = index === WORKFLOW_STEPS.length - 1;

                    return (
                        <div key={status} className="flex items-center flex-1 last:flex-none">
                            {/* Step circle */}
                            <div
                                className={cn(
                                    "flex items-center justify-center rounded-full transition-all duration-300 relative",
                                    "w-10 h-10 text-xs font-medium",
                                    isCompleted && "bg-green-500 text-white shadow-lg shadow-green-500/30",
                                    isCurrent && "bg-primary text-white ring-4 ring-primary/20 shadow-lg shadow-primary/30",
                                    !isCompleted && !isCurrent && "bg-muted text-muted-foreground"
                                )}
                                title={config.description}
                            >
                                {isCompleted ? (
                                    <Check className="h-5 w-5" />
                                ) : (
                                    <span className="font-semibold">{index + 1}</span>
                                )}
                            </div>

                            {/* Connector line */}
                            {!isLast && (
                                <div
                                    className={cn(
                                        "h-1 flex-1 mx-3 transition-all duration-300 rounded-full",
                                        isCompleted ? "bg-green-500" : "bg-muted"
                                    )}
                                />
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Labels */}
            <div className="flex justify-between mt-4">
                {WORKFLOW_STEPS.map((status, index) => {
                    const config = EPISODE_STATUS_CONFIG[status];
                    const isCurrent = index === currentIndex;

                    return (
                        <div
                            key={status}
                            className={cn(
                                "text-xs text-center transition-colors",
                                isCurrent ? "text-primary font-semibold" : "text-muted-foreground",
                                index === 0 && "text-left",
                                index === WORKFLOW_STEPS.length - 1 && "text-right"
                            )}
                            style={{
                                width: index === 0 || index === WORKFLOW_STEPS.length - 1
                                    ? "auto"
                                    : `${100 / WORKFLOW_STEPS.length}%`
                            }}
                            title={config.description}
                        >
                            {config.label}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
