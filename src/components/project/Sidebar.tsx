"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface SidebarProps {
    width?: string;
    header: {
        icon: LucideIcon;
        title: string;
        badge?: string | number;
        actions?: ReactNode;
    };
    children: ReactNode;
    footer?: ReactNode;
    className?: string;
}

export function Sidebar({ width = "w-[360px]", header, children, footer, className }: SidebarProps) {
    const { icon: Icon, title, badge, actions } = header;

    return (
        <div className={`${width} border-r bg-muted/10 flex flex-col h-full shrink-0 ${className || ""}`}>
            <div className="relative border-b bg-gradient-to-b from-background/70 via-background/50 to-muted/10 px-3 py-2 shrink-0">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(15,23,42,0.06),_transparent_60%)]" />
                <div className="relative flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <span className="h-7 w-7 rounded-lg border border-border/60 bg-background/80 shadow-sm flex items-center justify-center">
                            <Icon className="h-3.5 w-3.5 text-foreground/80" />
                        </span>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold tracking-tight text-foreground">
                                {title}
                            </span>
                            {badge !== undefined && (
                                <span className="rounded-full border border-border/70 bg-background/70 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                    {badge}
                                </span>
                            )}
                        </div>
                    </div>
                    {actions && (
                        <div className="flex items-center gap-2">
                            {actions}
                        </div>
                    )}
                </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2 scrollbar-thin">
                {children}
            </div>
            {footer && (
                <div className="p-3 border-t bg-gradient-to-t from-background to-transparent shrink-0">
                    {footer}
                </div>
            )}
        </div>
    );
}
