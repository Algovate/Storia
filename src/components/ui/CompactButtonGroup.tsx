import { Button } from "@/components/ui";
import { cn } from "@/lib/infra/utils";

interface CompactButtonOption<T> {
    readonly value: T;
    readonly label: string;
    readonly badge?: string;
}

interface CompactButtonGroupProps<T> {
    options: readonly CompactButtonOption<T>[];
    value: T;
    onChange: (value: T) => void;
    disabled?: boolean;
    className?: string;
}

export function CompactButtonGroup<T extends string>({
    options,
    value,
    onChange,
    disabled = false,
    className,
}: CompactButtonGroupProps<T>) {
    return (
        <div className={cn("flex gap-1", className)}>
            {options.map((opt) => (
                <button
                    key={opt.value}
                    type="button"
                    onClick={() => !disabled && onChange(opt.value)}
                    disabled={disabled}
                    className={cn(
                        "px-2.5 py-1 rounded text-xs font-medium transition-colors",
                        disabled && "opacity-50 cursor-not-allowed",
                        value === opt.value
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted/50 hover:bg-muted"
                    )}
                >
                    {opt.badge && <span className="text-[9px] text-primary mr-1">{opt.badge}</span>}
                    {opt.label}
                </button>
            ))}
        </div>
    );
}
