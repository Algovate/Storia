"use client";

import { Heart, Clock } from "lucide-react";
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
        <div className="grid grid-cols-2 gap-2 px-1 pb-1">
            {/* Emotion */}
            <div className="space-y-1">
                <label className="flex items-center gap-1 text-[10px] text-muted-foreground/80 dark:text-muted-foreground/90">
                    <Heart className="h-3 w-3" />
                    情感
                </label>
                <select
                    value={panel.emotion || ""}
                    onChange={(e) => onPanelChange("emotion", e.target.value)}
                    className="w-full h-7 rounded-sm border border-input/50 dark:border-input/60 bg-background dark:bg-background/80 text-foreground dark:text-foreground px-1.5 text-[10px] focus:ring-1 focus:ring-primary/20 hover:border-primary/40 dark:hover:border-primary/50 truncate"
                >
                    <option value="">自动</option>
                    {EMOTIONS.map((emotion) => (
                        <option key={emotion.value} value={emotion.value}>
                            {emotion.emoji} {emotion.label}
                        </option>
                    ))}
                </select>
            </div>

            {/* Rhythm Tag */}
            <div className="space-y-1">
                <label className="flex items-center gap-1 text-[10px] text-muted-foreground/80 dark:text-muted-foreground/90">
                    <Clock className="h-3 w-3" />
                    节奏
                </label>
                <select
                    value={panel.rhythmTag || ""}
                    onChange={(e) => onPanelChange("rhythmTag", e.target.value)}
                    className="w-full h-7 rounded-sm border border-input/50 dark:border-input/60 bg-background dark:bg-background/80 text-foreground dark:text-foreground px-1.5 text-[10px] focus:ring-1 focus:ring-primary/20 hover:border-primary/40 dark:hover:border-primary/50 truncate"
                >
                    <option value="">自动</option>
                    {RHYTHM_TAGS.map((rhythm) => (
                        <option key={rhythm.value} value={rhythm.value}>
                            {rhythm.icon} {rhythm.label} ({rhythm.defaultDuration}s)
                        </option>
                    ))}
                </select>
            </div>
        </div>
    );
}
