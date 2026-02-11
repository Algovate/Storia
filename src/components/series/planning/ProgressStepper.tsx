import React from 'react';
import { Check } from 'lucide-react';

export interface WorkflowStep {
    id: string;
    name: string;
    description: string;
    completed: boolean;
}

interface ProgressStepperProps {
    steps: WorkflowStep[];
    currentStep: number;
    onStepClick?: (stepIndex: number) => void;
}

export function ProgressStepper({ steps, currentStep, onStepClick }: ProgressStepperProps) {
    return (
        <div className="w-full bg-white border-b border-gray-200 px-6 py-4">
            <div className="max-w-6xl mx-auto">
                <div className="flex items-center justify-between">
                    {steps.map((step, index) => {
                        const isCompleted = step.completed;
                        const isCurrent = index === currentStep;
                        const isClickable = onStepClick && (isCompleted || index <= currentStep);

                        return (
                            <React.Fragment key={step.id}>
                                {/* Step Circle */}
                                <div className="flex flex-col items-center flex-1">
                                    <button
                                        onClick={() => isClickable && onStepClick?.(index)}
                                        disabled={!isClickable}
                                        className={`
                      relative flex items-center justify-center w-10 h-10 rounded-full
                      transition-all duration-200 mb-2
                      ${isCompleted
                                                ? 'bg-green-500 text-white hover:bg-green-600'
                                                : isCurrent
                                                    ? 'bg-blue-500 text-white ring-4 ring-blue-100 animate-pulse-slow'
                                                    : 'bg-gray-200 text-gray-400'
                                            }
                      ${isClickable ? 'cursor-pointer' : 'cursor-not-allowed'}
                    `}
                                    >
                                        {isCompleted ? (
                                            <Check className="w-5 h-5" />
                                        ) : (
                                            <span className="text-sm font-semibold">{index + 1}</span>
                                        )}
                                    </button>

                                    {/* Step Label */}
                                    <div className="text-center">
                                        <div
                                            className={`
                        text-sm font-medium
                        ${isCurrent ? 'text-blue-600' : isCompleted ? 'text-green-600' : 'text-gray-400'}
                      `}
                                        >
                                            {step.name}
                                        </div>
                                        {isCurrent && (
                                            <div className="text-xs text-gray-500 mt-1">
                                                {step.description}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Connector Line */}
                                {index < steps.length - 1 && (
                                    <div className="flex-1 h-0.5 mx-2 mb-8">
                                        <div
                                            className={`
                        h-full transition-all duration-500
                        ${step.completed ? 'bg-green-500' : 'bg-gray-200'}
                      `}
                                        />
                                    </div>
                                )}
                            </React.Fragment>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
