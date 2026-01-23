"use client";

import { cn } from "@/lib/infra/utils";
import { CAMERA_TYPES } from "@/lib/config/constants";
import { CAMERA_ANGLES } from "@/lib/config/camera";
import type { Panel } from "@/types/episode";

interface CameraSectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
}

export function CameraSection({
    panel,
    onPanelChange,
}: CameraSectionProps) {
    return (
        <div className="flex flex-col gap-3 p-1">
            {/* Camera Type */}
            <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground/80 dark:text-muted-foreground/90">
                    景别
                </label>
                <div className="flex flex-wrap gap-1">
                    {CAMERA_TYPES.map((type) => (
                        <button
                            key={type.value}
                            onClick={() => onPanelChange("cameraType", type.value)}
                            className={cn(
                                "py-0.5 px-1 rounded-sm text-[10px] font-medium transition-all border text-center truncate",
                                panel.cameraType === type.value
                                    ? "bg-primary text-primary-foreground border-primary shadow-sm dark:bg-primary dark:text-primary-foreground dark:border-primary/80"
                                    : "bg-background dark:bg-background/80 border-border/50 dark:border-border/60 hover:bg-muted dark:hover:bg-muted/80 text-muted-foreground dark:text-muted-foreground/90 hover:text-foreground dark:hover:text-foreground"
                            )}
                            title={type.label}
                        >
                            {type.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Camera Angle */}
            <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground/80 dark:text-muted-foreground/90">
                    角度
                </label>
                <div className="flex flex-wrap gap-1">
                    {CAMERA_ANGLES.map((angle) => {
                        const isSelected = panel.cameraAngle === angle.value;
                        return (
                            <button
                                key={angle.value}
                                onClick={() => onPanelChange("cameraAngle", angle.value)}
                                className={cn(
                                    "flex items-center gap-1.5 px-1.5 py-0.5 rounded-sm text-[10px] font-medium transition-all border text-left min-w-0 max-w-full",
                                    isSelected
                                        ? "bg-primary/10 dark:bg-primary/20 border-primary/30 dark:border-primary/50 text-primary dark:text-primary/90"
                                        : "bg-background dark:bg-background/80 border-border/50 dark:border-border/60 hover:bg-muted dark:hover:bg-muted/80 text-muted-foreground dark:text-muted-foreground/90 hover:text-foreground dark:hover:text-foreground"
                                )}
                                title={angle.description}
                            >
                                <span className="shrink-0 scale-75">{angle.icon}</span>
                                <span className="truncate min-w-0">{angle.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
