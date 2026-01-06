import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
    icon: LucideIcon;
    message: string;
    className?: string;
}

export function EmptyState({ icon: Icon, message, className }: EmptyStateProps) {
    return (
        <div className={`h-full flex flex-col items-center justify-center text-center p-4 space-y-2 text-muted-foreground ${className || ""}`}>
            <Icon className="h-8 w-8 opacity-20" />
            <p className="text-xs">{message}</p>
        </div>
    );
}

