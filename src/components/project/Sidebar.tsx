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
            <div className="h-11 border-b bg-background/50 backdrop-blur px-3 flex items-center justify-between shrink-0">
                <span className="font-semibold text-xs flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5" />
                    {title}
                </span>
                {(actions || badge !== undefined) && (
                    <div className="flex items-center gap-2">
                        {actions}
                        {badge !== undefined && (
                            <span className="text-[10px] text-muted-foreground">
                                {badge}
                            </span>
                        )}
                    </div>
                )}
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
