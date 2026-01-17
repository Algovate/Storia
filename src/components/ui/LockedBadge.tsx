import { Lock } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface LockedBadgeProps {
    label?: string;
    className?: string;
}

export function LockedBadge({ label = "系列锁定", className }: LockedBadgeProps) {
    return (
        <span className={cn(
            "flex items-center gap-1 text-[10px] bg-amber-500/10 text-amber-600 px-1.5 py-0.5 rounded border border-amber-500/20 whitespace-nowrap",
            className
        )}>
            <Lock className="h-2.5 w-2.5" /> {label}
        </span>
    );
}
