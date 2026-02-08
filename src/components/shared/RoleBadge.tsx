import React from "react";
import { cn } from "@/lib/infra/utils";
import { getRoleLabel } from "@/components/shared/resource/character/constants";

interface RoleBadgeProps {
    role: string;
    className?: string;
}

/**
 * Reusable role badge component
 */
export const RoleBadge = React.memo(({ role, className }: RoleBadgeProps) => (
    <span className={cn(
        "px-1.5 py-0.5 text-[10px] font-medium bg-primary/10 text-primary rounded",
        className
    )}>
        {getRoleLabel(role)}
    </span>
));

RoleBadge.displayName = "RoleBadge";
