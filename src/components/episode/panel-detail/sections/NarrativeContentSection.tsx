"use client";

import TextareaAutosize from "react-textarea-autosize";
import { Badge } from "@/components/ui";
import { MessageSquareQuote, Mic } from "lucide-react";
import type { Panel } from "@/types/episode";
import { cn } from "@/lib/infra/utils";

interface NarrativeContentSectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: string) => void;
}

export function NarrativeContentSection({
    panel,
    onPanelChange,
}: NarrativeContentSectionProps) {
    return (
        <div className="space-y-4 pt-1">
            {/* Dialogue */}
            <div className="space-y-1.5 group">
                <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-foreground/80 flex items-center gap-1.5 transition-colors group-hover:text-primary">
                        <MessageSquareQuote className="h-3.5 w-3.5" />
                        对话
                    </label>
                    {(panel.dialogue?.length || 0) > 0 && (
                        <Badge variant="secondary" className="text-[10px] h-4 px-1.5 font-normal bg-primary/10 text-primary hover:bg-primary/20">
                            {panel.dialogue?.length || 0} 字
                        </Badge>
                    )}
                </div>
                <div className="relative">
                    <TextareaAutosize
                        minRows={2}
                        value={panel.dialogue || ""}
                        onChange={(e) => onPanelChange("dialogue", e.target.value)}
                        placeholder="输入角色台词..."
                        className={cn(
                            "w-full rounded-md border text-sm px-3 py-2.5",
                            "bg-primary/5 border-primary/10",
                            "placeholder:text-muted-foreground/50",
                            "focus:outline-none focus:ring-1 focus:ring-primary/30 focus:border-primary/30",
                            "resize-none transition-all duration-200"
                        )}
                    />
                    <div className="absolute right-2 bottom-2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity">
                        <MessageSquareQuote className="h-4 w-4 text-primary/10" />
                    </div>
                </div>
            </div>

            {/* Narration */}
            <div className="space-y-1.5 group">
                <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 transition-colors group-hover:text-foreground">
                        <Mic className="h-3.5 w-3.5 opacity-70" />
                        旁白
                    </label>
                    {(panel.narration?.length || 0) > 0 && (
                        <Badge variant="outline" className="text-[10px] h-4 px-1.5 font-normal">
                            {panel.narration?.length || 0} 字
                        </Badge>
                    )}
                </div>
                <div className="relative">
                    <TextareaAutosize
                        minRows={2}
                        value={panel.narration || ""}
                        onChange={(e) => onPanelChange("narration", e.target.value)}
                        placeholder="输入旁白或画外音..."
                        className={cn(
                            "w-full rounded-md border text-sm px-3 py-2.5",
                            "bg-muted/30 border-border/50",
                            "text-muted-foreground focus:text-foreground",
                            "placeholder:text-muted-foreground/50",
                            "focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary/20 focus:bg-background",
                            "resize-none transition-all duration-200"
                        )}
                    />
                    <div className="absolute right-2 bottom-2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity">
                        <Mic className="h-4 w-4 text-muted-foreground/10" />
                    </div>
                </div>
            </div>
        </div>
    );
}
