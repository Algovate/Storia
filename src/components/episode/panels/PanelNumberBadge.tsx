"use client";

import { Badge } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import { Clapperboard } from "lucide-react";

interface PanelNumberBadgeProps {
    panelNumber: number;
    shotCount?: number;
    variant?: "default" | "compact";
    className?: string;
}

/**
 * PanelNumberBadge - Displays panel number badge
 * 
 * @example
 * <PanelNumberBadge panelNumber={1} />
 * <PanelNumberBadge panelNumber={5} variant="compact" />
 */
export function PanelNumberBadge({ 
    panelNumber, 
    shotCount = 0,
    variant = "default",
    className 
}: PanelNumberBadgeProps) {
    const baseClasses = "absolute top-2 left-2 z-20 flex items-center gap-1";
    
    if (variant === "compact") {
        return (
            <div className={cn(baseClasses, className)}>
                <div className="px-2 py-1 bg-black/70 text-white text-xs font-medium rounded flex items-center gap-1.5 uppercase">
                    <span>#{panelNumber}</span>
                    {shotCount > 1 && (
                        <span className="flex items-center gap-1 pl-1.5 border-l border-white/20 text-[10px] text-amber-400">
                            <Clapperboard className="h-3 w-3" />
                            {shotCount}
                        </span>
                    )}
                </div>
            </div>
        );
    }
    
    return (
        <div className={cn(baseClasses, className)}>
            <Badge
                variant="secondary"
                className="bg-black/80 text-white border-white/20 hover:bg-black/80 hover:text-white gap-1.5"
                title="分镜编号"
            >
                <span>#{panelNumber}</span>
                {shotCount > 1 && (
                    <span className="flex items-center gap-1 pl-1.5 border-l border-white/20 text-amber-400">
                        <Clapperboard className="h-3 w-3" />
                        {shotCount}
                    </span>
                )}
            </Badge>
        </div>
    );
}
