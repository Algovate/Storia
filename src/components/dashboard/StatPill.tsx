"use client";

import { LucideIcon } from "lucide-react";

interface StatPillProps {
    label: string;
    value: number;
    icon: LucideIcon;
    color?: string;
    animationDelay?: number;
}

/**
 * Compact stat display as a pill badge with icon
 */
export function StatPill({
    label,
    value,
    icon: Icon,
    color = "text-primary",
    animationDelay = 0,
}: StatPillProps) {
    return (
        <div
            className="flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-background/60 backdrop-blur-sm border border-border/50 animate-in-up"
            style={{ animationDelay: `${animationDelay}ms` }}
        >
            <Icon className={`h-4 w-4 ${color}`} />
            <span className="font-semibold text-sm">{value}</span>
            <span className="text-muted-foreground text-xs">{label}</span>
        </div>
    );
}
