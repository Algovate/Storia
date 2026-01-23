"use client";

import { Hash, Film, Heart, Gauge } from "lucide-react";
import { Badge } from "@/components/ui";
import type { Panel } from "@/types/episode";

interface PanelPositionSectionProps {
    panel: Panel;
}

export function PanelPositionSection({ panel }: PanelPositionSectionProps) {
    const hasContent = panel.order !== undefined || panel.scene?.order !== undefined || panel.emotion || panel.rhythmTag;
    
    if (!hasContent) {
        return null;
    }

    return (
        <div className="flex items-center gap-3 px-3 py-2.5 bg-muted/30 rounded-lg border border-border/50">
            {panel.order !== undefined && (
                <div className="flex items-center gap-1.5">
                    <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs font-medium">#{panel.order + 1}</span>
                </div>
            )}
            {panel.scene?.order !== undefined && (
                <div className="flex items-center gap-1.5">
                    <Film className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">场景 #{panel.scene.order + 1}</span>
                </div>
            )}
            {panel.emotion && (
                <div className="flex items-center gap-1.5">
                    <Heart className="h-3.5 w-3.5 text-pink-500" />
                    <span className="text-xs">{panel.emotion}</span>
                </div>
            )}
            {panel.rhythmTag && (
                <div className="flex items-center gap-1.5">
                    <Gauge className="h-3.5 w-3.5 text-blue-500" />
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">
                        {panel.rhythmTag}
                    </Badge>
                </div>
            )}
        </div>
    );
}
