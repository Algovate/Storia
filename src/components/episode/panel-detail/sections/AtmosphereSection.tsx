"use client";

import { cn } from "@/lib/infra/utils";
import { EMOTIONS } from "@/lib/config/constants";
import { RHYTHM_TAGS } from "@/lib/config/rhythm";
import type { Panel } from "@/types/episode";

interface AtmosphereSectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
}

export function AtmosphereSection({
    panel,
    onPanelChange,
}: AtmosphereSectionProps) {
    return (
        <div className="space-y-3 p-1">
            {/* Emotion */}
            <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground/80">
                    情感
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {EMOTIONS.map((emotion) => {
                        const isSelected = panel.emotion === emotion.value;
                        return (
                            <button
                                key={emotion.value}
                                onClick={() => onPanelChange("emotion", emotion.value)}
                                className={cn(
                                    "flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[10px] font-medium transition-all border",
                                    isSelected
                                        ? "bg-background border-primary/30 text-foreground shadow-sm ring-1 ring-primary/10"
                                        : "bg-background/50 border-transparent hover:bg-background text-muted-foreground hover:text-foreground hover:border-border/50"
                                )}
                            >
                                <span className={cn(
                                    "h-1 w-1 rounded-full",
                                    isSelected ? "bg-primary animate-pulse" : "bg-muted-foreground/30"
                                )} />
                                {emotion.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="h-px bg-border/40 w-full" />

            {/* Rhythm Tag */}
            <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground/80">
                    节奏
                </label>
                <div className="grid grid-cols-2 gap-2">
                    {RHYTHM_TAGS.map((rhythm) => {
                        const isSelected = panel.rhythmTag === rhythm.value;
                        return (
                            <button
                                key={rhythm.value}
                                onClick={() => onPanelChange("rhythmTag", rhythm.value)}
                                className={cn(
                                    "flex items-center justify-between px-1.5 py-1 rounded-sm text-[10px] font-medium transition-all border",
                                    isSelected
                                        ? "bg-primary/10 border-primary/30 text-primary"
                                        : "bg-background/50 border-transparent hover:bg-background text-muted-foreground hover:text-foreground hover:border-border/50"
                                )}
                                title={rhythm.description}
                            >
                                <div className="flex items-center gap-1 truncate">
                                    <span className="shrink-0 scale-75">{rhythm.icon}</span>
                                    <span>{rhythm.label}</span>
                                </div>
                                <span className="text-[9px] opacity-70 font-mono bg-background/50 px-1 rounded">
                                    {rhythm.defaultDuration}s
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
