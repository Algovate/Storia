"use client";

import { LucideIcon } from "lucide-react";

interface StatPillProps {
    label: string;
    value: number;
    icon: LucideIcon;
    color?: string;
    background?: string;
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
    background,
    animationDelay = 0,
}: StatPillProps) {
    return (
        <div
            className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-4 shadow-sm backdrop-blur-sm animate-in-up"
            style={{ animationDelay: `${animationDelay}ms` }}
        >
            {background && (
                <div className={`absolute inset-0 opacity-70 bg-gradient-to-br ${background}`} />
            )}

            <div className="relative flex items-start justify-between gap-3">
                <div className="h-10 w-10 rounded-xl bg-background/70 border border-white/10 flex items-center justify-center shadow-sm">
                    <Icon className={`h-5 w-5 ${color}`} />
                </div>
                <div className="flex flex-col items-end">
                    <span className="text-lg font-semibold leading-tight">{value}</span>
                    <span className="text-xs text-muted-foreground">{label}</span>
                </div>
            </div>
        </div>
    );
}
