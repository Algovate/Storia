"use client";

import { Textarea } from "@/components/ui";
import type { Panel } from "@/types/episode";

interface StartFrameDescriptionSectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
}

/**
 * 首帧图描述：静态画面描述，用于首帧图生成。
 * 拆分时由 AI 输出；可在此查看、编辑。有则生成用此，否则回退到视频描述。
 */
export function StartFrameDescriptionSection({
    panel,
    onPanelChange,
}: StartFrameDescriptionSectionProps) {
    const value = panel.startFrameDescription ?? "";

    return (
        <div className="space-y-1.5 p-1">
            <div className="px-1">
                <span className="text-[10px] text-muted-foreground/70 dark:text-muted-foreground/90">
                    首帧静态画面描述，用于首帧图生成；可留空则用视频描述
                </span>
            </div>
            <div className="relative">
                <Textarea
                    value={value}
                    onChange={(e) => onPanelChange("startFrameDescription", e.target.value)}
                    placeholder="例如：角色站在门口，手放门把手上。晨光从门缝透入，在地板投下细长光影。"
                    className="min-h-[88px] text-sm text-foreground dark:text-foreground bg-background/50 dark:bg-background/70 border-input/50 focus:ring-1 focus:ring-primary/20 transition-all shadow-sm resize-none"
                />
                <div className="absolute bottom-2 right-2 text-[10px] text-muted-foreground bg-background/80 dark:bg-background/90 px-1 rounded">
                    {value.length} 字
                </div>
            </div>
        </div>
    );
}
