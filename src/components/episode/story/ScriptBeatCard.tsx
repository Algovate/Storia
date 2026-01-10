"use client";

import { cn } from "@/lib/utils";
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
    const color =
        percentage >= 85 ? "text-green-400" :
            percentage >= 70 ? "text-yellow-400" :
                "text-red-400";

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
                "bg-gradient-to-br from-purple-500/10 to-purple-600/5",
                "border hover:shadow-lg",
                isSelected
                    ? "border-purple-500/50 ring-2 ring-purple-500/20 shadow-lg shadow-purple-500/10"
                    : "border-purple-500/20 hover:border-purple-500/40",
                "hover:-translate-y-0.5"
            )}
        >
            <div className="flex items-start gap-2">
                <div
                    className={cn(
                        "flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold flex-shrink-0",
                        isSelected
                            ? "bg-purple-500 text-white"
                            : "bg-purple-500/20 text-purple-400"
                    )}
                >
                    {index + 1}
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                    <div className="font-medium text-sm text-purple-300 leading-tight">
                        {beat.title}
                    </div>
                    <div className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                        {beat.summary}
                    </div>

                    {beat.dialogue && (
                        <div className="text-xs text-blue-300/80 italic border-l-2 border-blue-500/30 pl-2 py-1">
                            {beat.dialogue}
                        </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                        {beat.emotion && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-300 text-[10px]">
                                <Circle className="w-2 h-2 fill-current" />
                                {beat.emotion}
                            </span>
                        )}
                        {beat.cameraHint && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 text-[10px]">
                                📷 {beat.cameraHint}
                            </span>
                        )}
                    </div>

                    {/* Quality Score Indicators */}
                    {qualityScore && (
                        <div className="flex gap-3 pt-2 border-t border-purple-500/10">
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
