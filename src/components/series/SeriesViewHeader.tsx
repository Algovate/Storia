"use client";

import { ReactNode } from "react";
import { cn } from "@/lib/infra/utils";

interface SeriesViewHeaderProps {
    title: string;
    description?: string;
    icon?: ReactNode;
    actions?: ReactNode;
    className?: string;
}

export function SeriesViewHeader({
    title,
    description,
    icon,
    actions,
    className
}: SeriesViewHeaderProps) {
    return (
        <div className={cn("flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-6 border-b mb-6", className)}>
            <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
                    {icon && <span className="text-primary">{icon}</span>}
                    {title}
                </h1>
                {description && (
                    <p className="text-muted-foreground">
                        {description}
                    </p>
                )}
            </div>
            {actions && (
                <div className="flex items-center gap-2">
                    {actions}
                </div>
            )}
        </div>
    );
}
