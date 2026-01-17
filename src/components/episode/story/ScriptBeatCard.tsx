"use client";

import { cn } from "@/lib/infra/utils";
import type { ScriptBeat, QualityScore } from "@/types/script";
import { Circle } from "lucide-react";

interface ScriptBeatCardProps {
    beat: ScriptBeat;
    index: number;
    isSelected?: boolean;
    qualityScore?: QualityScore;
}

function QualityIndicator({ score, label }: { score: number; label: string }) {
    const percentage = Math.round(score * 100);
    // Use neutral/monochrome scales for quality indicators
    // High: solid, Mid: encoded opacity, Low: encoded opacity
    const color =
        percentage >= 85 ? "text-primary" :
            percentage >= 70 ? "text-primary/70" :
                "text-muted-foreground";

    return (
        <div className="flex items-center gap-1.5">
            <div className="relative w-8 h-8">
                <svg className="transform -rotate-90 w-8 h-8">
                    <circle
                        cx="16"
                        cy="16"
                        r="14"
                        stroke="currentColor"
                        strokeWidth="3"
                        fill="none"
                        className="text-muted/20"
                    />
                    <circle
                        cx="16"
                        cy="16"
                        r="14"
                        stroke="currentColor"
                        strokeWidth="3"
                        fill="none"
                        strokeDasharray={`${2 * Math.PI * 14}`}
                        strokeDashoffset={`${2 * Math.PI * 14 * (1 - score)}`}
                        className={cn("transition-all duration-500", color)}
                        strokeLinecap="round"
                    />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center text-[10px] font-bold">
                    {percentage}%
                </div>
            </div>
            <span className="text-[10px] text-muted-foreground">{label}</span>
        </div>
    );
}

export function ScriptBeatCard({ beat, index, isSelected, qualityScore }: ScriptBeatCardProps) {
    return (
        <div
            className={cn(
                "p-3 rounded-lg transition-all duration-200",
                "bg-card hover:bg-accent/5", // standard card background
                "border shadow-sm", // standard border
                isSelected
                    ? "border-primary ring-1 ring-primary" // selected state: standard primary border
                    : "border-border hover:border-primary/50", // default state
            )}
        >
            <div className="flex items-start gap-2">
                <div
                    className={cn(
                        "flex items-center justify-center w-6 h-6 rounded-md text-xs font-medium flex-shrink-0",
                        isSelected
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                    )}
                >
                    {index + 1}
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                    <div className="font-medium text-sm text-foreground leading-tight">
                        {beat.title}
                    </div>
                    <div className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                        {beat.summary}
                    </div>

                    {beat.dialogue && (
                        <div className="text-xs text-muted-foreground/80 italic border-l-2 border-muted pl-2 py-1">
                            {beat.dialogue}
                        </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                        {beat.emotion && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-muted text-muted-foreground border border-transparent">
                                <Circle className="w-2 h-2 fill-current opacity-50" />
                                {beat.emotion}
                            </span>
                        )}
                        {beat.cameraHint && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-muted text-muted-foreground border border-transparent">
                                📷 {beat.cameraHint}
                            </span>
                        )}
                    </div>

                    {/* Quality Score Indicators */}
                    {qualityScore && (
                        <div className="flex gap-3 pt-2 border-t border-border/50">
                            <QualityIndicator score={qualityScore.completeness} label="完整" />
                            <QualityIndicator score={qualityScore.coherence} label="连贯" />
                            <QualityIndicator score={qualityScore.visualClarity} label="视觉" />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
