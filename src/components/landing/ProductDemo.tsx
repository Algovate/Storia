"use client";

import { useEffect, useState } from "react";
import { Film, Sparkles, Zap, Play, CheckCircle2, Loader2 } from "lucide-react";

interface WorkflowStep {
    id: string;
    label: string;
    icon: React.ReactNode;
    duration: number;
}

const workflowSteps: WorkflowStep[] = [
    { id: "input", label: "输入故事", icon: <Film className="w-6 h-6" />, duration: 2000 },
    { id: "process", label: "AI 处理", icon: <Sparkles className="w-6 h-6" />, duration: 3000 },
    { id: "generate", label: "生成分镜", icon: <Zap className="w-6 h-6" />, duration: 2500 },
    { id: "output", label: "视频输出", icon: <Play className="w-6 h-6" />, duration: 2000 },
];

export function ProductDemo() {
    const [currentStep, setCurrentStep] = useState(0);
    const [isAnimating, setIsAnimating] = useState(false);

    useEffect(() => {
        const interval = setInterval(() => {
            setIsAnimating(true);
            setTimeout(() => {
                setCurrentStep((prev) => (prev + 1) % workflowSteps.length);
                setIsAnimating(false);
            }, 500);
        }, 4000);

        return () => clearInterval(interval);
    }, []);

    return (
        <div className="relative w-full max-w-5xl mx-auto">
            {/* Main Demo Container */}
            <div className="relative rounded-2xl overflow-hidden glass-card p-4 md:p-6">
                {/* Animated Background Gradient */}
                <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-chart-2/10 to-accent/20 animate-gradient opacity-50" />

                {/* Workflow Steps Indicator */}
                <div className="relative z-10 mb-6">
                    <div className="flex items-center justify-between gap-2 md:gap-4">
                        {workflowSteps.map((step, index) => {
                            const isActive = index === currentStep;
                            const isCompleted = index < currentStep;

                            return (
                                <div
                                    key={step.id}
                                    className="flex-1 flex flex-col items-center gap-2"
                                >
                                    {/* Step Icon */}
                                    <div
                                        className={`
                                        w-12 h-12 md:w-14 md:h-14 rounded-xl flex items-center justify-center
                                        transition-all duration-500
                                        ${
                                            isActive
                                                ? "bg-gradient-to-br from-primary to-chart-2 text-white scale-110 shadow-lg shadow-primary/50"
                                                : isCompleted
                                                  ? "bg-primary/30 text-primary"
                                                  : "bg-muted/50 text-muted-foreground"
                                        }
                                    `}
                                    >
                                        {isActive && isAnimating ? (
                                            <Loader2 className="w-6 h-6 md:w-7 md:h-7 animate-spin" />
                                        ) : isCompleted ? (
                                            <CheckCircle2 className="w-6 h-6 md:w-7 md:h-7" />
                                        ) : (
                                            step.icon
                                        )}
                                    </div>

                                    {/* Step Label */}
                                    <span
                                        className={`
                                        text-xs md:text-sm font-medium text-center
                                        transition-all duration-300
                                        ${
                                            isActive
                                                ? "text-primary font-semibold"
                                                : isCompleted
                                                  ? "text-muted-foreground"
                                                  : "text-muted-foreground/60"
                                        }
                                    `}
                                    >
                                        {step.label}
                                    </span>

                                    {/* Progress Line */}
                                    {index < workflowSteps.length - 1 && (
                                        <div className="absolute top-6 md:top-7 left-1/2 w-full h-0.5 bg-muted/30 -z-10">
                                            <div
                                                className={`
                                                h-full bg-gradient-to-r from-primary to-chart-2
                                                transition-all duration-500
                                                ${
                                                    isCompleted
                                                        ? "w-full"
                                                        : isActive
                                                          ? "w-1/2 animate-pulse"
                                                          : "w-0"
                                                }
                                            `}
                                            />
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Demo Preview Area */}
                <div className="relative z-10 aspect-video rounded-xl bg-gradient-to-br from-card/80 to-card/40 backdrop-blur-sm border border-border/50 overflow-hidden">
                    {/* Mock Interface Elements */}
                    <div className="absolute inset-0 p-4 md:p-6">
                        {/* Floating UI Panels */}
                        <div
                            className={`
                            absolute top-4 left-4 w-32 h-24 md:w-40 md:h-28 rounded-lg glass-card
                            transition-all duration-700
                            ${
                                currentStep === 0
                                    ? "opacity-100 translate-y-0 scale-100"
                                    : "opacity-0 translate-y-4 scale-95"
                            }
                        `}
                        >
                            <div className="p-3">
                                <div className="h-2 bg-primary/20 rounded mb-2 animate-pulse" />
                                <div className="h-2 bg-primary/20 rounded w-3/4 animate-pulse delay-100" />
                            </div>
                        </div>

                        <div
                            className={`
                            absolute top-4 right-4 w-24 h-24 md:w-32 md:h-32 rounded-full
                            bg-gradient-to-br from-primary/30 to-chart-2/30
                            flex items-center justify-center
                            transition-all duration-700
                            ${
                                currentStep === 1
                                    ? "opacity-100 scale-100 rotate-0"
                                    : "opacity-0 scale-50 rotate-180"
                            }
                        `}
                        >
                            <Sparkles className="w-8 h-8 md:w-10 md:h-10 text-primary animate-pulse" />
                        </div>

                        <div
                            className={`
                            absolute bottom-4 left-1/2 -translate-x-1/2 w-3/4 h-20 md:h-24 rounded-lg glass-card
                            transition-all duration-700
                            ${
                                currentStep === 2
                                    ? "opacity-100 translate-y-0 scale-100"
                                    : "opacity-0 translate-y-4 scale-95"
                            }
                        `}
                        >
                            <div className="p-4 flex items-center gap-3">
                                <div className="w-12 h-12 md:w-16 md:h-16 rounded bg-gradient-to-br from-chart-2 to-primary animate-pulse" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-2 bg-chart-2/30 rounded w-full animate-pulse" />
                                    <div className="h-2 bg-chart-2/30 rounded w-2/3 animate-pulse delay-200" />
                                </div>
                            </div>
                        </div>

                        <div
                            className={`
                            absolute inset-0 flex items-center justify-center
                            transition-all duration-700
                            ${
                                currentStep === 3
                                    ? "opacity-100 scale-100"
                                    : "opacity-0 scale-95"
                            }
                        `}
                        >
                            <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl bg-gradient-to-br from-primary via-chart-2 to-chart-3 flex items-center justify-center shadow-2xl shadow-primary/50 animate-pulse-slow">
                                <Play className="w-12 h-12 md:w-16 md:h-16 text-white" />
                            </div>
                        </div>

                        {/* Animated Particles - Hidden on mobile for performance */}
                        {currentStep === 1 && (
                            <>
                                {[...Array(6)].map((_, i) => (
                                    <div
                                        key={i}
                                        className="hidden md:block absolute w-2 h-2 bg-primary rounded-full animate-particle-float"
                                        style={{
                                            left: `${20 + i * 12}%`,
                                            top: `${30 + (i % 3) * 20}%`,
                                            animationDelay: `${i * 0.2}s`,
                                            animationDuration: `${2 + i * 0.3}s`,
                                        }}
                                    />
                                ))}
                            </>
                        )}
                    </div>

                    {/* Shimmer Effect Overlay */}
                    <div className="absolute inset-0 pointer-events-none">
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" />
                    </div>
                </div>

                {/* Glow Effect Behind */}
                <div className="absolute -inset-4 bg-primary/10 rounded-3xl blur-2xl -z-10 animate-pulse-slow" />
            </div>
        </div>
    );
}
