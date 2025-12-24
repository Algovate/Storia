"use client";

import { ProjectStatus } from "@prisma/client";
import { PROJECT_STATUS_CONFIG } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

interface WorkflowStepperProps {
    currentStatus: ProjectStatus;
}

const WORKFLOW_STEPS: ProjectStatus[] = [
    "INIT",
    "STORY_READY",
    "REF_READY",
    "GENERATING",
    "VERIFYING",
    "DONE",
];

export function WorkflowStepper({ currentStatus }: WorkflowStepperProps) {
    const currentIndex = WORKFLOW_STEPS.indexOf(currentStatus);

    return (
        <div className="w-full">
            <div className="flex items-center justify-between">
                {WORKFLOW_STEPS.map((status, index) => {
                    const config = PROJECT_STATUS_CONFIG[status];
                    const isCompleted = index < currentIndex;
                    const isCurrent = index === currentIndex;
                    const isLast = index === WORKFLOW_STEPS.length - 1;

                    return (
                        <div key={status} className="flex items-center flex-1 last:flex-none">
                            {/* Step circle */}
                            <div
                                className={cn(
                                    "flex items-center justify-center rounded-full transition-all duration-300",
                                    "w-8 h-8 text-xs font-medium",
                                    isCompleted && "bg-green-500 text-white",
                                    isCurrent && "bg-primary-500 text-white ring-4 ring-primary-100",
                                    !isCompleted && !isCurrent && "bg-muted text-muted-foreground"
                                )}
                            >
                                {isCompleted ? (
                                    <Check className="h-4 w-4" />
                                ) : (
                                    <span>{index + 1}</span>
                                )}
                            </div>

                            {/* Connector line */}
                            {!isLast && (
                                <div
                                    className={cn(
                                        "h-0.5 flex-1 mx-2 transition-all duration-300",
                                        isCompleted ? "bg-green-500" : "bg-muted"
                                    )}
                                />
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Labels */}
            <div className="flex justify-between mt-2">
                {WORKFLOW_STEPS.map((status, index) => {
                    const config = PROJECT_STATUS_CONFIG[status];
                    const isCurrent = index === currentIndex;

                    return (
                        <div
                            key={status}
                            className={cn(
                                "text-xs text-center transition-colors",
                                isCurrent ? "text-primary-500 font-medium" : "text-muted-foreground",
                                index === 0 && "text-left",
                                index === WORKFLOW_STEPS.length - 1 && "text-right"
                            )}
                            style={{
                                width: index === 0 || index === WORKFLOW_STEPS.length - 1
                                    ? "auto"
                                    : `${100 / WORKFLOW_STEPS.length}%`
                            }}
                        >
                            {config.label}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
