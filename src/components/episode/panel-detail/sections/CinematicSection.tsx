"use client";

import { Camera, Sun, Focus } from "lucide-react";
import type { Panel } from "@/types/episode";

interface CinematicSectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
}

export function CinematicSection({
    panel,
    onPanelChange,
}: CinematicSectionProps) {
    return (
        <div className="flex flex-wrap gap-x-6 gap-y-3">
            {/* Time of Day */}
            <div className="flex-1 min-w-[120px]">
                <label className="flex items-center gap-1 text-[10px] text-muted-foreground/80 dark:text-muted-foreground/90 mb-1.5">
                    <Sun className="h-3 w-3" />
                    光影
                </label>
                <select
                    value={panel.timeOfDay || ""}
                    onChange={(e) => onPanelChange("timeOfDay", e.target.value)}
                    className="w-full h-7 rounded-sm border border-input/50 dark:border-input/60 bg-background dark:bg-background/80 text-foreground dark:text-foreground px-1.5 text-[10px] focus:ring-1 focus:ring-primary/20 hover:border-primary/40 dark:hover:border-primary/50 truncate"
                >
                    <option value="">自动</option>
                    <option value="golden_hour">🌅 黄金</option>
                    <option value="blue_hour">🌆 蓝调</option>
                    <option value="noon">☀️ 正午</option>
                    <option value="night">🌙 夜晚</option>
                    <option value="overcast">☁️ 阴天</option>
                </select>
            </div>

            {/* Focal Length */}
            <div className="flex-1 min-w-[120px]">
                <label className="flex items-center gap-1 text-[10px] text-muted-foreground/80 dark:text-muted-foreground/90 mb-1.5">
                    <Camera className="h-3 w-3" />
                    焦距
                </label>
                <select
                    value={panel.focalLength || ""}
                    onChange={(e) => onPanelChange("focalLength", e.target.value)}
                    className="w-full h-7 rounded-sm border border-input/50 dark:border-input/60 bg-background dark:bg-background/80 text-foreground dark:text-foreground px-1.5 text-[10px] focus:ring-1 focus:ring-primary/20 hover:border-primary/40 dark:hover:border-primary/50 truncate"
                >
                    <option value="">自动</option>
                    <option value="16mm">16mm 超广</option>
                    <option value="24mm">24mm 广角</option>
                    <option value="35mm">35mm 标准</option>
                    <option value="50mm">50mm 人眼</option>
                    <option value="85mm">85mm 特写</option>
                    <option value="macro">Macro 微距</option>
                </select>
            </div>

            {/* Depth of Field */}
            <div className="flex-1 min-w-[120px]">
                <label className="flex items-center gap-1 text-[10px] text-muted-foreground/80 dark:text-muted-foreground/90 mb-1.5">
                    <Focus className="h-3 w-3" />
                    景深
                </label>
                <select
                    value={panel.depthOfField || ""}
                    onChange={(e) => onPanelChange("depthOfField", e.target.value)}
                    className="w-full h-7 rounded-sm border border-input/50 dark:border-input/60 bg-background dark:bg-background/80 text-foreground dark:text-foreground px-1.5 text-[10px] focus:ring-1 focus:ring-primary/20 hover:border-primary/40 dark:hover:border-primary/50 truncate"
                >
                    <option value="">自动</option>
                    <option value="shallow">浅(虚化)</option>
                    <option value="medium">标准</option>
                    <option value="deep">深(清晰)</option>
                    <option value="bokeh">强虚化</option>
                </select>
            </div>
        </div>
    );
}
