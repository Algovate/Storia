import { cn } from "@/lib/utils";
import { HTMLAttributes, forwardRef } from "react";

export interface BadgeProps extends HTMLAttributes<HTMLDivElement> {
    variant?: "default" | "secondary" | "outline" | "success" | "warning" | "error";
}

const Badge = forwardRef<HTMLDivElement, BadgeProps>(
    ({ className, variant = "default", ...props }, ref) => {
        return (
            <div
                ref={ref}
                className={cn(
                    "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                    "transition-colors duration-200",
                    variant === "default" && "bg-primary-500 text-white",
                    variant === "secondary" && "bg-secondary text-secondary-foreground",
                    variant === "outline" && "border border-current bg-transparent",
                    variant === "success" && "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
                    variant === "warning" && "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300",
                    variant === "error" && "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
                    className
                )}
                {...props}
            />
        );
    }
);

Badge.displayName = "Badge";

export { Badge };
