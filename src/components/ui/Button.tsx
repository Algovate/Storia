import { cn } from "@/lib/infra/utils";
import type { AnchorHTMLAttributes } from "react";
import { ButtonHTMLAttributes, forwardRef } from "react";
import { Loader2 } from "lucide-react";

import Link from "next/link";
// ... imports

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: "default" | "secondary" | "outline" | "ghost" | "destructive" | "link";
    size?: "default" | "sm" | "lg" | "icon";
    isLoading?: boolean;
    href?: string;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant = "default", size = "default", isLoading = false, href, children, ...props }, ref) => {
        const compClassName = cn(
            "inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-300",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            "disabled:pointer-events-none disabled:opacity-50",
            "active:scale-[0.98]",
            // Variants
            variant === "default" &&
            "bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-md hover:shadow-lg hover:brightness-110 border border-primary-400/20",
            variant === "secondary" &&
            "bg-secondary text-secondary-foreground hover:bg-secondary/80 shadow-sm border border-secondary/50",
            variant === "outline" &&
            "border border-input bg-background hover:bg-accent/5 hover:text-accent-foreground hover:border-accent/50",
            variant === "ghost" &&
            "hover:bg-accent/10 hover:text-accent-foreground",
            variant === "destructive" &&
            "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-sm",
            variant === "link" &&
            "text-primary underline-offset-4 hover:underline",
            // Sizes
            size === "default" && "h-10 px-4 py-2",
            size === "sm" && "h-9 rounded-md px-3",
            size === "lg" && "h-11 rounded-md px-8 text-base",
            size === "icon" && "h-10 w-10",
            className
        );

        if (href) {
            return (
                <Link
                    href={href}
                    className={compClassName}
                    {...(props as AnchorHTMLAttributes<HTMLAnchorElement>)}
                >
                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {children}
                </Link>
            );
        }

        return (
            <button
                className={compClassName}
                ref={ref}
                disabled={isLoading || props.disabled}
                {...props}
            >
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {children}
            </button>
        );
    }
);

Button.displayName = "Button";

export { Button };
