"use client";

import { Textarea, Badge } from "@/components/ui";
import { MessageCircle } from "lucide-react";
import type { Panel } from "@/types/project";

interface NarrativeContentSectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: string) => void;
}

export function NarrativeContentSection({
    panel,
    onPanelChange,
}: NarrativeContentSectionProps) {
    return (
        <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-2 mb-0.5">
                <div className="h-px bg-border flex-1" />
                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">叙事内容</span>
                <div className="h-px bg-border flex-1" />
            </div>

            {/* Dialogue */}
            <div className="space-y-0.5">
                <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                        <MessageCircle className="h-3.5 w-3.5" />
                        对话
                    </label>
                    {(panel.dialogue?.length || 0) > 0 && (
                        <Badge variant="outline" className="text-[10px] h-5 px-1.5 font-normal">
                            {panel.dialogue?.length || 0} 字
                        </Badge>
                    )}
                </div>
                <Textarea
                    value={panel.dialogue || ""}
                    onChange={(e) => onPanelChange("dialogue", e.target.value)}
                    placeholder="输入角色台词..."
                    className="min-h-[44px] text-sm resize-none bg-muted/20 focus:bg-background transition-all border-none focus:ring-1 focus:ring-primary/20"
                />
            </div>

            {/* Narration */}
            <div className="space-y-0.5">
                <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                        <MessageCircle className="h-3.5 w-3.5 opacity-70" />
                        旁白
                    </label>
                    {(panel.narration?.length || 0) > 0 && (
                        <Badge variant="outline" className="text-[10px] h-5 px-1.5 font-normal">
                            {panel.narration?.length || 0} 字
                        </Badge>
                    )}
                </div>
                <Textarea
                    value={panel.narration || ""}
                    onChange={(e) => onPanelChange("narration", e.target.value)}
                    placeholder="输入旁白或画外音..."
                    className="min-h-[44px] text-sm resize-none bg-muted/20 focus:bg-background transition-all border-none focus:ring-1 focus:ring-primary/20"
                />
            </div>
        </div>
    );
}
