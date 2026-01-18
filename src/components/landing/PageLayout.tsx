"use client";

import { ReactNode } from "react";
import { AnimatedBackground } from "./AnimatedBackground";
import { cn } from "@/lib/infra/utils";

interface PageLayoutProps {
    children: ReactNode;
    backgroundVariant?: "default" | "minimal";
    backgroundOpacity?: number;
    className?: string;
    contentClassName?: string;
}

export function PageLayout({
    children,
    backgroundVariant = "default",
    backgroundOpacity = 60,
    className,
    contentClassName,
}: PageLayoutProps) {
    return (
        <div
            className={cn(
                "min-h-screen bg-background text-foreground overflow-hidden relative",
                className
            )}
        >
            <AnimatedBackground variant={backgroundVariant} opacity={backgroundOpacity} />
            <div className={cn("relative z-10", contentClassName)}>{children}</div>
        </div>
    );
}
