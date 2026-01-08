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
        <div className="space-y-4 pt-1 px-1">
            {/* Camera Section */}
            <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground/90">
                    <div className="h-3 w-0.5 rounded-full bg-blue-500" />
                    镜头参数
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-3 rounded-lg border bg-muted/20">
                    {/* Camera Type */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                            景别
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                            {CAMERA_TYPES.map((type) => (
                                <button
                                    key={type.value}
                                    onClick={() => onPanelChange("cameraType", type.value)}
                                    className={cn(
                                        "py-1 px-1.5 rounded-md text-[11px] font-medium transition-all border text-center truncate",
                                        panel.cameraType === type.value
                                            ? "bg-primary text-primary-foreground border-primary shadow-sm ring-1 ring-primary/20"
                                            : "bg-background border-border/50 hover:bg-muted text-muted-foreground hover:text-foreground"
                                    )}
                                    title={type.label}
                                >
                                    {type.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Camera Angle */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                            机位角度
                        </label>
                        <div className="grid grid-cols-1 gap-1.5">
                            {CAMERA_ANGLES.map((angle) => {
                                const isSelected = panel.cameraAngle === angle.value;
                                return (
                                    <button
                                        key={angle.value}
                                        onClick={() => onPanelChange("cameraAngle", angle.value)}
                                        className={cn(
                                            "flex items-center gap-2 px-2 py-1 rounded-md text-[11px] font-medium transition-all border w-full text-left",
                                            isSelected
                                                ? "bg-primary/10 border-primary/30 text-primary"
                                                : "bg-background border-border/50 hover:bg-muted text-muted-foreground hover:text-foreground"
                                        )}
                                        title={angle.description}
                                    >
                                        <span className="shrink-0">{angle.icon}</span>
                                        <span className="truncate">{angle.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Atmosphere Section */}
            <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground/90">
                    <div className="h-3 w-0.5 rounded-full bg-purple-500" />
                    氛围与节奏
                </div>

                <div className="space-y-3 p-3 rounded-lg border bg-muted/20">
                    {/* Emotion */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                            情感氛围
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                            {EMOTIONS.map((emotion) => {
                                const isSelected = panel.emotion === emotion.value;
                                return (
                                    <button
                                        key={emotion.value}
                                        onClick={() => onPanelChange("emotion", emotion.value)}
                                        className={cn(
                                            "flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium transition-all border",
                                            isSelected
                                                ? "bg-background border-primary/30 text-foreground shadow-sm ring-1 ring-primary/10"
                                                : "bg-background/50 border-transparent hover:bg-background text-muted-foreground hover:text-foreground hover:border-border/50"
                                        )}
                                    >
                                        <span className={cn(
                                            "h-1.5 w-1.5 rounded-full",
                                            isSelected ? "bg-primary animate-pulse" : "bg-muted-foreground/30"
                                        )} />
                                        {emotion.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="h-px bg-border/50 w-full" />

                    {/* Rhythm Tag */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                            节奏控制
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                            {RHYTHM_TAGS.map((rhythm) => {
                                const isSelected = panel.rhythmTag === rhythm.value;
                                return (
                                    <button
                                        key={rhythm.value}
                                        onClick={() => onPanelChange("rhythmTag", rhythm.value)}
                                        className={cn(
                                            "flex items-center justify-between px-2 py-1.5 rounded-md text-[11px] font-medium transition-all border",
                                            isSelected
                                                ? "bg-primary/10 border-primary/30 text-primary"
                                                : "bg-background/50 border-transparent hover:bg-background text-muted-foreground hover:text-foreground hover:border-border/50"
                                        )}
                                        title={rhythm.description}
                                    >
                                        <div className="flex items-center gap-1.5 truncate">
                                            <span className="shrink-0">{rhythm.icon}</span>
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
            </div>
        </div>
    );
}
