"use client";

import { cn } from "@/lib/infra/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface CollapsedSidebarToggleProps {
    side: "left" | "right";
    onClick: () => void;
    label: string;
    className?: string;
}

/**
 * A minimal toggle button shown when a sidebar is collapsed.
 * Displays a chevron icon pointing toward the collapsed sidebar.
 */
export function CollapsedSidebarToggle({
    side,
    onClick,
    label,
    className,
}: CollapsedSidebarToggleProps) {
    const Icon = side === "left" ? ChevronRight : ChevronLeft;

    return (
        <div
            className={cn(
                "w-10 bg-muted/10 flex items-center justify-center shrink-0",
                side === "left" ? "border-r" : "border-l",
                className
            )}
        >
            <button
                type="button"
                onClick={onClick}
                className="h-8 w-8 rounded-md border border-border/60 bg-background/70 text-muted-foreground hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                aria-label={label}
                title={label}
            >
                <Icon className="h-4 w-4" />
            </button>
        </div>
    );
}
