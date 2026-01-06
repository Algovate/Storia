"use client";

import { LucideIcon } from "lucide-react";

interface SidebarHeaderProps {
    icon: LucideIcon;
    title: string;
    badge?: string | number;
}

export function SidebarHeader({ icon: Icon, title, badge }: SidebarHeaderProps) {
    return (
        <div className="h-11 border-b bg-background/50 backdrop-blur px-3 flex items-center justify-between shrink-0">
            <span className="font-semibold text-xs flex items-center gap-1.5">
                <Icon className="h-3.5 w-3.5" />
                {title}
            </span>
            {badge !== undefined && (
                <span className="text-[10px] text-muted-foreground">
                    {badge}
                </span>
            )}
        </div>
    );
}

