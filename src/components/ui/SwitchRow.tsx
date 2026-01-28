"use client";

import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/infra/utils";

interface SwitchRowProps {
    icon: React.ElementType;
    label: string;
    description?: string;
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    variant?: "default" | "inverted";
    size?: "default" | "sm";
    disabled?: boolean;
    className?: string;
}

export function SwitchRow({
    icon: Icon,
    label,
    description,
    checked,
    onCheckedChange,
    variant = "default",
    size = "default",
    disabled = false,
    className,
}: SwitchRowProps) {
    const isOn = variant === "inverted" ? !checked : checked;
    const isSmall = size === "sm";

    return (
        <div
            className={cn(
                "flex items-center justify-between rounded-lg transition-colors border border-transparent",
                isSmall ? "py-1.5 px-2.5" : "py-2.5 px-3",
                disabled
                    ? "bg-muted/30 opacity-60 cursor-not-allowed"
                    : "bg-muted/30 hover:bg-muted/50 hover:border-border/30",
                className
            )}
        >
            <div className="flex items-center gap-3">
                <Icon className={cn(
                    "flex-shrink-0 transition-colors",
                    isSmall ? "h-3.5 w-3.5" : "h-4 w-4",
                    isOn ? "text-primary" : "text-muted-foreground"
                )} />
                <div className="flex-1 min-w-0">
                    <span className={cn(
                        "font-medium block truncate",
                        isSmall ? "text-xs" : "text-sm"
                    )}>
                        {label}
                    </span>
                    {description && (
                        <p className={cn(
                            "text-muted-foreground truncate max-w-[280px]",
                            isSmall ? "text-[10px]" : "text-xs"
                        )}>
                            {description}
                        </p>
                    )}
                </div>
            </div>
            <Switch
                checked={checked}
                onCheckedChange={onCheckedChange}
                disabled={disabled}
                className={isSmall ? "scale-75 origin-right" : ""}
            />
        </div>
    );
}

