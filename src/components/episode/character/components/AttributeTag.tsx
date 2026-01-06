import { type LucideIcon } from "lucide-react";

interface AttributeTagProps {
    icon?: LucideIcon;
    label: string;
    value?: string | null;
}

export function AttributeTag({ icon: Icon, label, value }: AttributeTagProps) {
    if (!value) return null;
    return (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 border border-border/50 text-[10px] text-muted-foreground font-medium" title={label}>
            {Icon && <Icon className="w-3 h-3 opacity-50" />}
            <span>{value}</span>
        </div>
    );
}
