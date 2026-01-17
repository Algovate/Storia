"use client";

import { cn } from "@/lib/infra/utils";
import { BGM_MOODS } from "@/lib/audio/soundDesign";
import { Label } from "@/components/ui";

interface BGMMoodSelectorProps {
    selectedMood: string | null;
    onSelect: (mood: string) => void;
    className?: string;
}

export function BGMMoodSelector({
    selectedMood,
    onSelect,
    className
}: BGMMoodSelectorProps) {
    return (
        <div className={cn("space-y-3", className)}>
            <Label className="text-muted-foreground">选择情绪风格</Label>
            <div className="grid grid-cols-5 gap-2">
                {BGM_MOODS.map((mood) => {
                    const isSelected = selectedMood === mood.value;
                    return (
                        <button
                            key={mood.value}
                            onClick={() => onSelect(mood.value)}
                            className={cn(
                                "group relative flex flex-col items-center p-3 rounded-xl border transition-all duration-200",
                                "hover:scale-[1.02] active:scale-[0.98]",
                                "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                                isSelected
                                    ? "border-primary bg-primary/5 shadow-md"
                                    : "border-border/50 hover:border-primary/30 hover:bg-muted/50"
                            )}
                            title={mood.label}
                        >
                            {/* Mood indicator circle */}
                            <div className="relative mb-1.5">
                                <div className={cn(
                                    "w-5 h-5 rounded-full shadow-sm transition-all duration-200",
                                    mood.color,
                                    isSelected && "scale-110 shadow-lg"
                                )} />
                                {/* Glow effect when selected */}
                                {isSelected && (
                                    <div className={cn(
                                        "absolute inset-0 rounded-full blur-md opacity-50 -z-10",
                                        mood.color
                                    )} />
                                )}
                            </div>
                            <span className={cn(
                                "text-xs font-medium transition-colors",
                                isSelected ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
                            )}>
                                {mood.label}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
