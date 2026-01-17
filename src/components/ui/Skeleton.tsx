import { cn } from "@/lib/infra/utils";

interface SkeletonProps {
    className?: string;
    variant?: "default" | "circular" | "text";
}

export function Skeleton({ className, variant = "default" }: SkeletonProps) {
    return (
        <div
            className={cn(
                "animate-pulse rounded-md bg-muted",
                variant === "circular" && "rounded-full",
                variant === "text" && "h-4",
                className
            )}
        />
    );
}

