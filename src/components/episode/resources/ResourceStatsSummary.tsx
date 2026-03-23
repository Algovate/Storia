"use client";

import { User, MapPin, Film, Package, Clapperboard } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface ResourceStatItem {
    icon: LucideIcon;
    count: number;
    label: string;
    borderColor: string;
    bgColor: string;
    textColor: string;
    iconColor: string;
}

interface ResourceStatsSummaryProps {
    characterCount: number;
    sceneCount: number;
    panelCount?: number;
    shotCount?: number;
    itemCount?: number;
    itemsLength?: number; // Fallback for item count if itemCount is undefined
    className?: string;
}

/**
 * Compact resource statistics summary component
 * Displays counts for characters, scenes, shots/panels, and items in a compact inline format
 */
export function ResourceStatsSummary({
    characterCount,
    sceneCount,
    panelCount,
    shotCount,
    itemCount,
    itemsLength = 0,
    className = "",
}: ResourceStatsSummaryProps) {
    const stats: ResourceStatItem[] = [
        {
            icon: User,
            count: characterCount,
            label: "角色",
            borderColor: "border-slate-200/70 dark:border-slate-700/70",
            bgColor: "bg-slate-50/80 dark:bg-slate-800/80",
            textColor: "text-slate-900 dark:text-slate-100",
            iconColor: "text-slate-600 dark:text-slate-300",
        },
        {
            icon: MapPin,
            count: sceneCount,
            label: "场景",
            borderColor: "border-emerald-200/70 dark:border-emerald-700/70",
            bgColor: "bg-emerald-50/70 dark:bg-emerald-900/30",
            textColor: "text-emerald-900 dark:text-emerald-200",
            iconColor: "text-emerald-700 dark:text-emerald-300",
        },
    ];

    // Show shot count (narrative units) if provided — preferred over panel count
    if (shotCount !== undefined) {
        stats.push({
            icon: Clapperboard,
            count: shotCount,
            label: "镜头",
            borderColor: "border-indigo-200/70 dark:border-indigo-700/70",
            bgColor: "bg-indigo-50/70 dark:bg-indigo-900/30",
            textColor: "text-indigo-900 dark:text-indigo-200",
            iconColor: "text-indigo-700 dark:text-indigo-300",
        });
    } else if (panelCount !== undefined) {
        // Fallback: show panel count if shot count is not available
        stats.push({
            icon: Film,
            count: panelCount,
            label: "分镜",
            borderColor: "border-sky-200/70 dark:border-sky-700/70",
            bgColor: "bg-sky-50/70 dark:bg-sky-900/30",
            textColor: "text-sky-900 dark:text-sky-200",
            iconColor: "text-sky-700 dark:text-sky-300",
        });
    }

    // Add item count if provided or if items array has items
    if (itemCount !== undefined || itemsLength > 0) {
        stats.push({
            icon: Package,
            count: itemCount ?? itemsLength,
            label: "道具",
            borderColor: "border-amber-200/70 dark:border-amber-700/70",
            bgColor: "bg-amber-50/70 dark:bg-amber-900/30",
            textColor: "text-amber-900 dark:text-amber-200",
            iconColor: "text-amber-700 dark:text-amber-300",
        });
    }

    return (
        <div className={`flex items-center gap-1 flex-wrap ${className}`}>
            {stats.map((stat, index) => {
                const Icon = stat.icon;
                return (
                    <div
                        key={index}
                        className={`flex items-center gap-0.5 rounded border ${stat.borderColor} ${stat.bgColor} px-1.5 py-0.5 text-[10px]`}
                    >
                        <Icon className={`h-3 w-3 ${stat.iconColor}`} />
                        <span className={`font-semibold ${stat.textColor}`}>
                            {stat.count}
                        </span>
                        <span className={stat.iconColor}>{stat.label}</span>
                    </div>
                );
            })}
        </div>
    );
}
