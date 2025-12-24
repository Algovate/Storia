import { cn } from "@/lib/utils";
import { ButtonHTMLAttributes, forwardRef } from "react";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: "default" | "secondary" | "outline" | "ghost" | "destructive";
    size?: "default" | "sm" | "lg" | "icon";
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant = "default", size = "default", ...props }, ref) => {
        return (
            <button
                className={cn(
                    "inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium transition-all duration-200",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                    "disabled:pointer-events-none disabled:opacity-50",
                    "active:scale-[0.98]",
                    // Variants
                    variant === "default" &&
                    "bg-primary-500 text-white hover:bg-primary-600 shadow-sm",
                    variant === "secondary" &&
                    "bg-secondary text-secondary-foreground hover:bg-secondary/80",
                    variant === "outline" &&
                    "border border-input bg-background hover:bg-accent/10 hover:text-accent-foreground",
                    variant === "ghost" &&
                    "hover:bg-accent/10 hover:text-accent-foreground",
                    variant === "destructive" &&
                    "bg-red-500 text-white hover:bg-red-600",
                    // Sizes
                    size === "default" && "h-10 px-4 py-2 text-sm",
                    size === "sm" && "h-8 px-3 text-xs",
                    size === "lg" && "h-12 px-8 text-base",
                    size === "icon" && "h-10 w-10",
                    className
                )}
                ref={ref}
                {...props}
            />
        );
    }
);

Button.displayName = "Button";

export { Button };
