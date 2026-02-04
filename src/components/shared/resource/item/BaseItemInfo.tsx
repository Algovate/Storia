import React from "react";
import { Package, Sparkles } from "lucide-react";
import type { EpisodeItem, SeriesItem } from "@/types/episode";

interface BaseItemInfoProps {
    item: EpisodeItem | SeriesItem;
    mode?: 'compact' | 'full';
}

/**
 * Shared item information display component
 * Used by both Episode-level and Series-level item detail views
 */
export function BaseItemInfo({
    item,
    mode = 'full'
}: BaseItemInfoProps) {
    // Type guard helpers for Series-only properties
    const visualDescription = ('visualDescription' in item ? item.visualDescription : undefined) as string | undefined;
    const symbolicMeaning = ('symbolicMeaning' in item ? item.symbolicMeaning : undefined) as string | undefined;

    if (mode === 'compact') {
        return (
            <div className="space-y-2">
                {visualDescription && (
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Sparkles className="w-3 h-3" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">物品描述</span>
                        </div>
                        <p className="text-xs text-foreground/80 leading-relaxed bg-muted/10 p-2 rounded-md border border-border/30">
                            {visualDescription}
                        </p>
                    </div>
                )}
            </div>
        );
    }

    // Full mode
    return (
        <div className="space-y-4">
            {visualDescription && (
                <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Sparkles className="w-3 h-3" />
                        <span className="text-[10px] font-bold uppercase tracking-wider">视觉描述</span>
                    </div>
                    <p className="text-xs text-foreground/80 leading-relaxed bg-muted/10 p-2 rounded-md border border-border/30">
                        {visualDescription}
                    </p>
                </div>
            )}

            {symbolicMeaning && (
                <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Package className="w-3 h-3" />
                        <span className="text-[10px] font-bold uppercase tracking-wider">象征意义</span>
                    </div>
                    <p className="text-xs text-foreground/80 leading-relaxed bg-muted/10 p-2 rounded-md border border-border/30">
                        {symbolicMeaning}
                    </p>
                </div>
            )}
        </div>
    );
}
