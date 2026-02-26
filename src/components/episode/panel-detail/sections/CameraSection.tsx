"use client";

import { Camera, Eye } from "lucide-react";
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
        <div className="grid grid-cols-2 gap-2 px-1 pb-1">
            {/* Camera Type */}
            <div className="space-y-1">
                <label className="flex items-center gap-1 text-[10px] text-muted-foreground/80 dark:text-muted-foreground/90">
                    <Camera className="h-3 w-3" />
                    景别
                </label>
                <select
                    value={panel.cameraType || ""}
                    onChange={(e) => onPanelChange("cameraType", e.target.value)}
                    className="w-full h-7 rounded-sm border border-input/50 dark:border-input/60 bg-background dark:bg-background/80 text-foreground dark:text-foreground px-1.5 text-[10px] focus:ring-1 focus:ring-primary/20 hover:border-primary/40 dark:hover:border-primary/50 truncate"
                >
                    <option value="">自动</option>
                    {CAMERA_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>
                            {type.label}
                        </option>
                    ))}
                </select>
            </div>

            {/* Camera Angle */}
            <div className="space-y-1">
                <label className="flex items-center gap-1 text-[10px] text-muted-foreground/80 dark:text-muted-foreground/90">
                    <Eye className="h-3 w-3" />
                    角度
                </label>
                <select
                    value={panel.cameraAngle || ""}
                    onChange={(e) => onPanelChange("cameraAngle", e.target.value)}
                    className="w-full h-7 rounded-sm border border-input/50 dark:border-input/60 bg-background dark:bg-background/80 text-foreground dark:text-foreground px-1.5 text-[10px] focus:ring-1 focus:ring-primary/20 hover:border-primary/40 dark:hover:border-primary/50 truncate"
                >
                    <option value="">自动</option>
                    {CAMERA_ANGLES.map((angle) => (
                        <option key={angle.value} value={angle.value}>
                            {angle.icon} {angle.label}
                        </option>
                    ))}
                </select>
            </div>
        </div>
    );
}
