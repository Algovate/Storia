"use client";

import Link from "next/link";
import { Film } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface BrandLogoProps {
    href?: string;
    size?: "sm" | "md" | "lg";
    showTagline?: boolean;
    className?: string;
    iconClassName?: string;
    textClassName?: string;
}

export function BrandLogo({
    href = "/",
    size = "md",
    showTagline = true,
    className,
    iconClassName,
    textClassName,
}: BrandLogoProps) {
    const sizeClasses = {
        sm: {
            icon: "w-8 h-8",
            iconInner: "w-4 h-4",
            text: "text-xl",
            tagline: "text-xs",
        },
        md: {
            icon: "w-10 h-10",
            iconInner: "w-5 h-5",
            text: "text-xl",
            tagline: "text-sm",
        },
        lg: {
            icon: "w-12 h-12",
            iconInner: "w-6 h-6",
            text: "text-4xl md:text-5xl",
            tagline: "text-sm md:text-base",
        },
    };

    const classes = sizeClasses[size];

    const content = (
        <div className={cn("flex items-center gap-2 md:gap-3 group", className)}>
            <div
                className={cn(
                    classes.icon,
                    "rounded-xl gradient-primary flex items-center justify-center glow-sm group-hover:glow-primary group-hover:scale-110 transition-all duration-300 icon-bounce",
                    iconClassName
                )}
            >
                <Film className={cn(classes.iconInner, "text-white")} />
            </div>
            <div className="flex flex-col">
                <span
                    className={cn(
                        classes.text,
                        "font-bold gradient-text animate-shimmer-enhanced",
                        textClassName
                    )}
                >
                    好剧工坊
                </span>
                {showTagline && (
                    <p className={cn(classes.tagline, "text-muted-foreground mt-1")}>
                        让好故事动起来
                    </p>
                )}
            </div>
        </div>
    );

    if (href) {
        return (
            <Link href={href} className="inline-block">
                {content}
            </Link>
        );
    }

    return content;
}
