"use client";

import { useState } from "react";
import { Badge } from "@/components/ui";
import { Video, User, Lightbulb, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ScriptBeat } from "@/types/script";

interface ScriptBeatCardProps {
    beat: ScriptBeat;
    index: number;
}

export function ScriptBeatCard({ beat, index }: ScriptBeatCardProps) {
    const [isExpanded, setIsExpanded] = useState(false);

    const hasDetails = beat.cameraHint || beat.dialogue || beat.note;

    return (
        <div
            className={cn(
                "group border rounded-lg bg-card transition-all duration-200",
                "hover:border-primary/30 hover:shadow-sm",
                isExpanded && "border-primary/20 shadow-sm"
            )}
        >
            {/* Compact Header Row */}
            <div
                className="flex items-center gap-3 px-3 py-2 cursor-pointer"
                onClick={() => hasDetails && setIsExpanded(!isExpanded)}
            >
                {/* Index Badge */}
                <span className="flex-shrink-0 h-5 w-5 rounded-full bg-primary/10 text-primary text-[10px] font-semibold flex items-center justify-center">
                    {index + 1}
                </span>

                {/* Title */}
                <span className="font-medium text-sm truncate flex-1 min-w-0">
                    {beat.title || "未命名节拍"}
                </span>

                {/* Summary - truncated */}
                <span className="text-xs text-muted-foreground truncate max-w-[200px] hidden sm:block">
                    {beat.summary}
                </span>

                {/* Emotion Badge */}
                {beat.emotion && (
                    <Badge variant="outline" className="text-[10px] h-5 px-1.5 flex-shrink-0">
                        {beat.emotion}
                    </Badge>
                )}

                {/* Detail Indicators */}
                <div className="flex items-center gap-1 flex-shrink-0">
                    {beat.cameraHint && (
                        <span title="镜头提示">
                            <Video className="h-3 w-3 text-muted-foreground/60" />
                        </span>
                    )}
                    {beat.dialogue && (
                        <span title="对话">
                            <User className="h-3 w-3 text-muted-foreground/60" />
                        </span>
                    )}
                    {beat.note && (
                        <span title="备注">
                            <Lightbulb className="h-3 w-3 text-amber-500/60" />
                        </span>
                    )}
                </div>

                {/* Expand Toggle */}
                {hasDetails && (
                    <button
                        className="p-0.5 rounded hover:bg-muted/50 transition-colors"
                        onClick={(e) => {
                            e.stopPropagation();
                            setIsExpanded(!isExpanded);
                        }}
                    >
                        {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                        ) : (
                            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                    </button>
                )}
            </div>

            {/* Expanded Details */}
            {isExpanded && hasDetails && (
                <div className="px-3 pb-3 pt-1 border-t border-border/50 space-y-2 animate-in fade-in duration-200">
                    {/* Full Summary */}
                    <p className="text-xs text-muted-foreground pl-8">
                        {beat.summary}
                    </p>

                    {beat.cameraHint && (
                        <div className="flex items-start gap-2 pl-8 text-xs text-muted-foreground">
                            <Video className="h-3 w-3 mt-0.5 flex-shrink-0" />
                            <span>{beat.cameraHint}</span>
                        </div>
                    )}

                    {beat.dialogue && (
                        <div className="flex items-start gap-2 pl-8 text-xs text-muted-foreground">
                            <User className="h-3 w-3 mt-0.5 flex-shrink-0" />
                            <span className="italic">&ldquo;{beat.dialogue}&rdquo;</span>
                        </div>
                    )}

                    {beat.note && (
                        <div className="flex items-start gap-2 pl-8 text-xs text-amber-600/80">
                            <Lightbulb className="h-3 w-3 mt-0.5 flex-shrink-0" />
                            <span>{beat.note}</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
