"use client";

import { cn } from "@/lib/utils";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/constants";
import { RHYTHM_TAGS } from "@/lib/config/rhythm";
import { CAMERA_ANGLES } from "@/lib/config/camera";
import type { Panel } from "@/types/episode";

interface VisualPropertiesSectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: string) => void;
}

export function VisualPropertiesSection({
    panel,
    onPanelChange,
}: VisualPropertiesSectionProps) {
    return (
        <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-2 mb-0.5">
                <div className="h-px bg-border flex-1" />
                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">画面参数</span>
                <div className="h-px bg-border flex-1" />
            </div>

            {/* Camera Type */}
            <div>
                <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
                    景别
                </label>
                <div className="grid grid-cols-3 gap-2">
                    {CAMERA_TYPES.map((type) => (
                        <button
                            key={type.value}
                            onClick={() => onPanelChange("cameraType", type.value)}
                            className={cn(
                                "py-1 px-2 rounded-md text-xs font-medium transition-all border",
                                panel.cameraType === type.value
                                    ? "bg-primary text-primary-foreground border-primary shadow-sm ring-1 ring-primary/20"
                                    : "bg-card hover:bg-accent border-transparent hover:border-input text-muted-foreground hover:text-foreground"
                            )}
                        >
                            {type.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Camera Angle */}
            <div>
                <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
                    机位角度
                </label>
                <div className="flex flex-wrap gap-2">
                    {CAMERA_ANGLES.map((angle) => {
                        const isSelected = panel.cameraAngle === angle.value;
                        return (
                            <button
                                key={angle.value}
                                onClick={() => onPanelChange("cameraAngle", angle.value)}
                                className={cn(
                                    "flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium transition-all border",
                                    isSelected
                                        ? "bg-primary/10 border-primary/20 text-primary"
                                        : "bg-transparent border-transparent hover:bg-accent hover:text-foreground text-muted-foreground"
                                )}
                                title={angle.description}
                            >
                                <span>{angle.icon}</span>
                                {angle.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Emotion */}
            <div>
                <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
                    情感氛围
                </label>
                <div className="flex flex-wrap gap-2">
                    {EMOTIONS.map((emotion) => {
                        const isSelected = panel.emotion === emotion.value;
                        return (
                            <button
                                key={emotion.value}
                                onClick={() => onPanelChange("emotion", emotion.value)}
                                className={cn(
                                    "flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium transition-all border",
                                    isSelected
                                        ? "bg-background border-primary/30 text-foreground shadow-sm ring-1 ring-primary/10"
                                        : "bg-muted/30 border-transparent hover:bg-muted text-muted-foreground hover:text-foreground"
                                )}
                            >
                                <span className={cn(
                                    "h-2 w-2 rounded-full",
                                    isSelected ? "bg-primary animate-pulse" : "bg-muted-foreground/30"
                                )} />
                                {emotion.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Rhythm Tag */}
            <div>
                <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
                    节奏标签
                </label>
                <div className="flex flex-wrap gap-2">
                    {RHYTHM_TAGS.map((rhythm) => {
                        const isSelected = panel.rhythmTag === rhythm.value;
                        return (
                            <button
                                key={rhythm.value}
                                onClick={() => onPanelChange("rhythmTag", rhythm.value)}
                                className={cn(
                                    "flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium transition-all border",
                                    isSelected
                                        ? "bg-primary/10 border-primary/20 text-primary"
                                        : "bg-transparent border-transparent hover:bg-accent hover:text-foreground text-muted-foreground"
                                )}
                                title={rhythm.description}
                            >
                                <span>{rhythm.icon}</span>
                                {rhythm.label}
                                <span className="text-[10px] opacity-70 ml-1">{rhythm.defaultDuration}s</span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
