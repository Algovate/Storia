"use client";

import type { Panel } from "@/types/episode";

interface AdvancedSectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
}

export function AdvancedSection({
    panel,
    onPanelChange,
}: AdvancedSectionProps) {
    return (
        <div className="space-y-3 p-1">
            {/* Motion Prompt */}
            <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground/80">
                    动态描述
                </label>
                <textarea
                    value={panel.motionPrompt || ''}
                    onChange={(e) => onPanelChange("motionPrompt", e.target.value)}
                    placeholder="扩展的动作细节描述..."
                    className="w-full text-[10px] min-h-[50px] px-2 py-1.5 rounded-sm border border-border/50 bg-background/50 resize-none focus:outline-none focus:ring-1 focus:ring-primary/30"
                    rows={2}
                />
            </div>

            {/* Negative Prompt */}
            <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground/80">
                    负面提示
                </label>
                <textarea
                    value={panel.negativePrompt || ''}
                    onChange={(e) => onPanelChange("negativePrompt", e.target.value)}
                    placeholder="避免的画面问题..."
                    className="w-full text-[10px] min-h-[50px] px-2 py-1.5 rounded-sm border border-border/50 bg-background/50 resize-none focus:outline-none focus:ring-1 focus:ring-primary/30"
                    rows={2}
                />
            </div>
        </div>
    );
}
