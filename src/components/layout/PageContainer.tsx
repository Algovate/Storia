import { ReactNode } from "react";
import { cn } from "@/lib/infra/utils";

interface PageContainerProps {
    children: ReactNode;
    className?: string;
    maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" | "4xl" | "6xl" | "full";
    withPadding?: boolean;
}

const maxWidthClasses = {
    sm: "max-w-screen-sm",
    md: "max-w-screen-md",
    lg: "max-w-screen-lg",
    xl: "max-w-screen-xl",
    "2xl": "max-w-screen-2xl",
    "4xl": "max-w-6xl",
    "6xl": "max-w-7xl",
    full: "max-w-full",
};

export function PageContainer({
    children,
    className,
    maxWidth = "xl",
    withPadding = true,
}: PageContainerProps) {
    return (
        <div
            className={cn(
                "mx-auto w-full",
                maxWidthClasses[maxWidth],
                withPadding && "px-4 sm:px-6 lg:px-8",
                className
            )}
        >
            {children}
        </div>
    );
}

interface PageHeaderProps {
    title: string;
    description?: string;
    action?: ReactNode;
    icon?: React.ComponentType<{ className?: string }>;
    className?: string;
}

export function PageHeader({
    title,
    description,
    action,
    icon: Icon,
    className,
}: PageHeaderProps) {
    return (
        <div className={cn("mb-8", className)}>
            <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                        {Icon && (
                            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                                <Icon className="h-5 w-5 text-primary" />
                            </div>
                        )}
                        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
                    </div>
                    {description && (
                        <p className="text-muted-foreground mt-2 max-w-2xl">
                            {description}
                        </p>
                    )}
                </div>
                {action && <div className="flex-shrink-0">{action}</div>}
            </div>
        </div>
    );
}

