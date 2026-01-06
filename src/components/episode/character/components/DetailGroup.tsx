import { type LucideIcon } from "lucide-react";

interface DetailGroupProps {
    icon: LucideIcon;
    title: string;
    children: React.ReactNode;
}

export function DetailGroup({ icon: Icon, title, children }: DetailGroupProps) {
    return (
        <div className="space-y-2">
            <h5 className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest flex items-center gap-2">
                <Icon className="w-3 h-3" />
                {title}
            </h5>
            <div className="bg-muted/10 rounded-lg p-1 border border-transparent">
                {children}
            </div>
        </div>
    );
}
