"use client";

import { Textarea, Button } from "@/components/ui";
import { Wand2, Loader2 } from "lucide-react";
import type { Panel } from "@/types/episode";
import { useActionExpansion } from "@/hooks/panels/useActionExpansion";

interface ActionSectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
}

export function ActionSection({
    panel,
    onPanelChange,
}: ActionSectionProps) {
    const { expandAction, isExpanding } = useActionExpansion({
        episodeId: panel.episodeId,
        panelId: panel.id,
        onSuccess: (newAction) => onPanelChange("action", newAction),
    });

    const effectiveAction = panel.action || "";

    return (
        <div className="space-y-1.5 p-1">
            <div className="flex justify-between items-center px-1">
                <span className="text-[10px] text-muted-foreground/70 dark:text-muted-foreground/90">
                    详细描述画面中的动作、人物和环境
                </span>
                <Button
                    variant="ghost"
                    size="sm"
                    className="h-5 px-2 text-[10px] text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30"
                    onClick={expandAction}
                    disabled={isExpanding || !effectiveAction}
                    title="智能生成画面细节"
                >
                    {isExpanding ? (
                        <Loader2 className="h-3 w-3 animate-spin mr-1" />
                    ) : (
                        <Wand2 className="h-3 w-3 mr-1" />
                    )}
                    {isExpanding ? "增强中..." : "细节增强"}
                </Button>
            </div>

            <div className="relative">
                <Textarea
                    value={effectiveAction}
                    onChange={(e) => onPanelChange("action", e.target.value)}
                    placeholder="例如：一个男人站在雨中，神情忧郁..."
                    className="min-h-[120px] text-sm text-foreground dark:text-foreground bg-background/50 dark:bg-background/70 border-input/50 focus:ring-1 focus:ring-primary/20 transition-all shadow-sm resize-none"
                />
                <div className="absolute bottom-2 right-2 text-[10px] text-muted-foreground bg-background/80 dark:bg-background/90 px-1 rounded">
                    {effectiveAction.length} 字
                </div>
            </div>
        </div>
    );
}
