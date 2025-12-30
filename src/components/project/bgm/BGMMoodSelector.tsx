"use client";

import { cn } from "@/lib/utils";
import { BGM_MOODS } from "@/lib/soundDesign";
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
            <Label>选择情绪风格</Label>
            <div className="grid grid-cols-5 gap-2">
                {BGM_MOODS.map((mood) => (
                    <button
                        key={mood.value}
                        onClick={() => onSelect(mood.value)}
                        className={cn(
                            "flex flex-col items-center p-2 rounded-lg border transition-all",
                            "hover:border-primary/50 hover:bg-primary/5",
                            selectedMood === mood.value
                                ? "border-primary bg-primary/10"
                                : "border-border"
                        )}
                        title={mood.label}
                    >
                        <div className={cn(
                            "w-4 h-4 rounded-full mb-1",
                            mood.color
                        )} />
                        <span className="text-xs">{mood.label}</span>
                    </button>
                ))}
            </div>
        </div>
    );
}
