import { Layers } from "lucide-react";
import { cn } from "@/lib/utils";

interface TransitionPickerProps {
    value?: string;
    onChange?: (value: string) => void;
}

const TRANSITIONS = [
    { value: "cut", label: "直切" },
    { value: "fade", label: "淡入" },
    { value: "dissolve", label: "溶解" },
    { value: "wipe", label: "划变" },
];

export function TransitionPicker({ value, onChange }: TransitionPickerProps) {
    return (
        <div className="space-y-2">
            <div className="flex items-center gap-1.5">
                <div className="p-1 bg-green-500/10 rounded-md">
                    <Layers className="h-3.5 w-3.5 text-green-500" />
                </div>
                <span className="text-sm font-medium">转场效果</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
                {TRANSITIONS.map((trans) => (
                    <button
                        key={trans.value}
                        onClick={() => onChange?.(trans.value)}
                        className={cn(
                            "py-1 rounded-md text-[10px] font-medium transition-all border",
                            value === trans.value
                                ? "bg-primary/5 border-primary text-primary"
                                : "bg-card hover:bg-muted/50 border-input text-muted-foreground hover:text-foreground"
                        )}
                    >
                        {trans.label}
                    </button>
                ))}
            </div>
        </div>
    );
}
