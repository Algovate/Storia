"use client";

import { cn } from "@/lib/infra/utils";

interface UnifiedTopBarProps {
    left?: React.ReactNode;
    center?: React.ReactNode;
    right?: React.ReactNode;
    className?: string;
}

export function UnifiedTopBar({ left, center, right, className }: UnifiedTopBarProps) {
    return (
        <header className={cn(
            "sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
            "h-14", // Standardized height
            className
        )}>
            <div className="w-full px-4 sm:px-6 flex h-full items-center justify-start gap-4">
                {/* Left Section */}
                <div className="flex items-center gap-4 min-w-0 flex-shrink-0">
                    {left}
                </div>

                {/* Center Section */}
                {center && (
                    <div className="flex-1 flex items-center justify-center min-w-0">
                        {center}
                    </div>
                )}

                {/* Right Section */}
                {right && (
                    <div className="flex items-center gap-3 flex-shrink-0 ml-auto">
                        {right}
                    </div>
                )}
            </div>
        </header>
    );
}

export function TopBarDivider() {
    return <div className="h-4 w-px bg-border hidden sm:block mx-2" />;
}
