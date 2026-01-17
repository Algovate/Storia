import { cn } from "@/lib/infra/utils";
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
                    "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors duration-200 border",
                    variant === "default" && "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
                    variant === "secondary" && "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
                    variant === "outline" && "text-foreground",
                    variant === "success" && "border-transparent bg-green-500/15 text-green-700 dark:text-green-400 hover:bg-green-500/25",
                    variant === "warning" && "border-transparent bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 hover:bg-yellow-500/25",
                    variant === "error" && "border-transparent bg-red-500/15 text-red-700 dark:text-red-400 hover:bg-red-500/25",
                    className
                )}
                {...props}
            />
        );
    }
);

Badge.displayName = "Badge";

export { Badge };
