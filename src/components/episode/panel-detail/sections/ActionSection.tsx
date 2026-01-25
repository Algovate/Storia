"use client";

import { Textarea } from "@/components/ui";
import type { Panel } from "@/types/episode";

interface ActionSectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
}

export function ActionSection({
    panel,
    onPanelChange,
}: ActionSectionProps) {
    const effectiveAction = panel.action || "";

    return (
        <div className="space-y-1.5 p-1">
            <div className="flex justify-between items-center px-1">
                <span className="text-[10px] text-muted-foreground/70 dark:text-muted-foreground/90">
                    详细描述该分镜的视频内容：场景、动作与变化
                </span>
            </div>

            <div className="relative">
                <Textarea
                    value={effectiveAction}
                    onChange={(e) => onPanelChange("action", e.target.value)}
                    placeholder="例如：角色从门口缓缓走向桌前，表情凝重，每一步都很沉重..."
                    className="min-h-[120px] text-sm text-foreground dark:text-foreground bg-background/50 dark:bg-background/70 border-input/50 focus:ring-1 focus:ring-primary/20 transition-all shadow-sm resize-none"
                />
                <div className="absolute bottom-2 right-2 text-[10px] text-muted-foreground bg-background/80 dark:bg-background/90 px-1 rounded">
                    {effectiveAction.length} 字
                </div>
            </div>
        </div>
    );
}
