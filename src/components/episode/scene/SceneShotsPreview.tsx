"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Clapperboard } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { Shot } from "@/types/episode";

const INITIAL_VISIBLE = 4;

interface SceneShotsPreviewProps {
    shots: Shot[];
}

export function SceneShotsPreview({ shots }: SceneShotsPreviewProps) {
    const [expanded, setExpanded] = useState(false);

    const sorted = [...shots].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const visible = expanded ? sorted : sorted.slice(0, INITIAL_VISIBLE);
    const hidden = sorted.length - INITIAL_VISIBLE;

    if (sorted.length === 0) return null;

    return (
        <div className="space-y-2 pt-2 border-t border-border/40">
            {/* Section header */}
            <div className="flex items-center gap-1.5 text-[9px] font-semibold text-muted-foreground uppercase tracking-wider">
                <Clapperboard className="h-3 w-3 opacity-60" />
                镜头 ({sorted.length})
            </div>

            {/* Shot rows */}
            <div className="flex flex-col gap-1">
                {visible.map((shot) => (
                    <ShotRow key={shot.id} shot={shot} />
                ))}
            </div>

            {/* Expand / collapse control */}
            {hidden > 0 && (
                <button
                    type="button"
                    onClick={() => setExpanded((v) => !v)}
                    className="w-full flex items-center justify-center gap-1 py-1 rounded-md text-[10px] text-muted-foreground hover:text-foreground hover:bg-muted/20 transition-colors"
                >
                    {expanded ? (
                        <>
                            <ChevronUp className="h-3 w-3" />
                            收起
                        </>
                    ) : (
                        <>
                            <ChevronDown className="h-3 w-3" />
                            还有 {hidden} 个镜头
                        </>
                    )}
                </button>
            )}
        </div>
    );
}

function ShotRow({ shot }: { shot: Shot }) {
    const index = (shot.order ?? 0) + 1;

    return (
        <div
            className={cn(
                "group flex gap-2.5 px-2 py-1.5 rounded-md border transition-colors",
                "bg-muted/5 border-border/20 hover:border-border/50 hover:bg-muted/20"
            )}
        >
            {/* Index */}
            <div className="mt-0.5 w-4 h-4 shrink-0 rounded text-[9px] font-bold text-muted-foreground/60 flex items-center justify-center tabular-nums">
                {index}
            </div>

            {/* Body */}
            <div className="flex-1 min-w-0 space-y-1">
                {/* Action */}
                <p className="text-[11px] leading-relaxed text-foreground/90 font-medium line-clamp-2">
                    {shot.action || (
                        <span className="italic text-muted-foreground">无动作描述</span>
                    )}
                </p>

                {/* Dialogue */}
                {shot.dialogue && (
                    <p className="text-[10px] leading-snug text-muted-foreground border-l-2 border-primary/25 pl-2 line-clamp-2">
                        <span className="text-primary/60 font-semibold mr-0.5">「</span>
                        {shot.dialogue}
                        <span className="text-primary/60 font-semibold ml-0.5">」</span>
                    </p>
                )}

                {/* Meta: emotion */}
                {shot.emotion && (
                    <span className="inline-block text-[9px] px-1.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-900/30 border border-rose-200/60 dark:border-rose-700/50 text-rose-600 dark:text-rose-300">
                        {shot.emotion}
                    </span>
                )}
            </div>
        </div>
    );
}
