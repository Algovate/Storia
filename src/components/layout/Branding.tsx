"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface BrandingProps {
    variant?: "full" | "compact" | "icon";
    className?: string;
    href?: string;
}

export function Branding({ variant = "full", className, href = "/" }: BrandingProps) {
    const isFull = variant === "full";
    const isIcon = variant === "icon";

    return (
        <Link
            href={href}
            className={cn("flex items-center gap-2 hover:opacity-80 transition-opacity", className)}
        >
            <div className={cn(
                "rounded-lg gradient-primary flex items-center justify-center shadow-md shadow-primary/20 ring-1 ring-white/20",
                isFull ? "h-9 w-9 rounded-xl shadow-lg" : "h-8 w-8"
            )}>
                <Sparkles className={cn("text-white", isFull ? "h-5 w-5" : "h-4 w-4")} />
            </div>

            {!isIcon && (
                <div className="flex flex-col">
                    <span className={cn("font-bold", isFull ? "text-xl tracking-tight hidden sm:inline" : "text-sm hidden sm:block")}>
                        好剧工坊
                    </span>
                    {isFull && (
                        <span className="text-[10px] text-muted-foreground font-medium hidden sm:inline leading-none">
                            让好故事动起来
                        </span>
                    )}
                </div>
            )}
        </Link>
    );
}
