"use client";

import { Switch } from "@/components/ui/switch";

interface SwitchRowProps {
    icon: React.ElementType;
    label: string;
    description?: string;
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    variant?: "default" | "inverted";
}

export function SwitchRow({
    icon: Icon,
    label,
    description,
    checked,
    onCheckedChange,
    variant = "default"
}: SwitchRowProps) {
    const isOn = variant === "inverted" ? !checked : checked;
    return (
        <div className="flex items-center justify-between py-2.5 px-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
            <div className="flex items-center gap-3">
                <Icon className={`h-4 w-4 ${isOn ? "text-primary" : "text-muted-foreground"}`} />
                <div>
                    <span className="text-sm font-medium">{label}</span>
                    {description && <p className="text-xs text-muted-foreground">{description}</p>}
                </div>
            </div>
            <Switch checked={checked} onCheckedChange={onCheckedChange} />
        </div>
    );
}
