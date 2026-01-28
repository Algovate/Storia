"use client";

import React from "react";
import { cn } from "@/lib/infra/utils";
import { Check, AlertCircle, X } from "lucide-react";
import type { WizardStep } from "@/hooks/useStoryWizard";
import { useToast } from "@/components/ui/Toast";

/**
 * Props for the WizardLayout component
 */
interface WizardLayoutProps {
    /** Current step in the wizard (1-4) */
    currentStep: WizardStep;
    /** Error message to display, if any */
    error: string | null;
    /** Error code to distinguish error types */
    errorCode?: string | null;
    /** Callback to dismiss the error banner */
    onErrorDismiss: () => void;
    /** Child components to render in the main content area */
    children: React.ReactNode;
}

const STEPS = [
    { id: 1, label: "资源", description: "识别与确认" },
    { id: 2, label: "场景", description: "时空结构" },
    { id: 3, label: "分镜", description: "视觉生成" },
] as const;


/**
 * Layout component for the story import wizard
 * 
 * Provides a multi-step progress indicator, error banner, and content area
 * for the wizard flow.
 * 
 * @param props - Component props
 */

export function WizardLayout({
    currentStep,
    error,
    errorCode,
    onErrorDismiss,
    children,
}: WizardLayoutProps) {
    const { warning } = useToast();

    // Handle TIMEOUT error with Toast instead of banner
    React.useEffect(() => {
        if (errorCode === "TIMEOUT" && error) {
            warning(`处理耗时较长: ${error}`);
            // Auto dismiss the error state from parent effectively by calling dismiss (optional, or just rely on not rendering)
            // But if we want to clear the state, we can't do it directly.
            // Just suppressing the banner is enough.
        }
    }, [errorCode, error, warning]);

    // Don't show banner for TIMEOUT errors (handled by Toast)
    const showErrorBanner = error && errorCode !== "TIMEOUT";

    return (
        <div className="min-h-screen bg-background flex flex-col">
            {/* Header with Steps */}
            <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-10">
                <div className="max-w-5xl mx-auto px-6 py-4">
                    <h1 className="text-lg font-semibold mb-4">故事导入向导</h1>
                    <nav aria-label="Progress">
                        <ol className="flex items-center gap-2">
                            {STEPS.map((step, index) => {
                                const isComplete = step.id < currentStep;
                                const isCurrent = step.id === currentStep;
                                const isUpcoming = step.id > currentStep;

                                return (
                                    <React.Fragment key={step.id}>
                                        <li className="flex items-center gap-2" aria-current={isCurrent ? "step" : undefined}>
                                            <div
                                                className={cn(
                                                    "flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium transition-colors",
                                                    isComplete && "bg-primary text-primary-foreground",
                                                    isCurrent && "bg-primary/20 text-primary border-2 border-primary",
                                                    isUpcoming && "bg-muted text-muted-foreground"
                                                )}
                                                aria-label={`Step ${step.id}: ${step.label}`}
                                            >
                                                {isComplete ? (
                                                    <Check className="w-4 h-4" />
                                                ) : (
                                                    step.id
                                                )}
                                            </div>
                                            <div className="hidden sm:block">
                                                <p
                                                    className={cn(
                                                        "text-sm font-medium",
                                                        isCurrent ? "text-foreground" : "text-muted-foreground"
                                                    )}
                                                >
                                                    {step.label}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {step.description}
                                                </p>
                                            </div>
                                        </li>
                                        {index < STEPS.length - 1 && (
                                            <div
                                                className={cn(
                                                    "flex-1 h-0.5 min-w-[2rem] max-w-[4rem]",
                                                    step.id < currentStep ? "bg-primary" : "bg-muted"
                                                )}
                                            />
                                        )}
                                    </React.Fragment>
                                );
                            })}
                        </ol>
                    </nav>
                </div>
            </header>

            {/* Error Banner */}
            {showErrorBanner && (
                <div className="bg-destructive/10 border-b border-destructive/20 px-6 py-3">
                    <div className="max-w-5xl mx-auto flex items-center justify-between">
                        <div className="flex items-center gap-2 text-destructive">
                            <AlertCircle className="w-4 h-4" />
                            <span className="text-sm">{error}</span>
                        </div>
                        <button onClick={onErrorDismiss} className="text-destructive hover:text-destructive/80">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}

            {/* Main Content */}
            <main className="flex-1 overflow-auto">
                <div className="max-w-5xl mx-auto px-6 py-8">
                    {children}
                </div>
            </main>
        </div>
    );
}
