"use client";

import { Badge } from "@/components/ui";
import { cn } from "@/lib/infra/utils";

interface PanelNumberBadgeProps {
    panelNumber: number;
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
    variant = "default",
    className 
}: PanelNumberBadgeProps) {
    const baseClasses = "absolute top-2 left-2 z-20";
    
    if (variant === "compact") {
        return (
            <div className={cn(baseClasses, className)}>
                <div className="px-2 py-1 bg-black/70 text-white text-xs font-medium rounded">
                    #{panelNumber}
                </div>
            </div>
        );
    }
    
    return (
        <div className={cn(baseClasses, className)}>
            <Badge
                variant="secondary"
                className="bg-black/80 text-white border-white/20 hover:bg-black/80 hover:text-white"
                title="分镜编号"
            >
                #{panelNumber}
            </Badge>
        </div>
    );
}
