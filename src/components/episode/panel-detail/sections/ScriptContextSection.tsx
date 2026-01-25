"use client";

import { MessageCircle, Mic } from "lucide-react";
import type { Panel } from "@/types/episode";
import { cn } from "@/lib/infra/utils";

interface ScriptContextSectionProps {
    panel: Panel;
    className?: string;
}

export function ScriptContextSection({
    panel,
    className
}: ScriptContextSectionProps) {
    const hasDialogue = !!panel.dialogue;
    const hasNarration = !!panel.narration;

    if (!hasDialogue && !hasNarration) return null;

    return (
        <div className={cn("space-y-2 rounded-md bg-muted/30 p-2.5 border border-border/40", className)}>
            {hasDialogue && (
                <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                        <MessageCircle className="h-3 w-3" />
                        <span>对话</span>
                    </div>
                    <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                        “{panel.dialogue}”
                    </p>
                </div>
            )}

            {hasDialogue && hasNarration && <div className="h-px bg-border/40 my-1" />}

            {hasNarration && (
                <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                        <Mic className="h-3 w-3" />
                        <span>旁白</span>
                    </div>
                    <p className="text-xs text-muted-foreground italic leading-relaxed">
                        {panel.narration}
                    </p>
                </div>
            )}
        </div>
    );
}
