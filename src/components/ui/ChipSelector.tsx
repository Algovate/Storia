"use client";

interface ChipSelectorOption {
    value: string;
    label: string;
}

interface ChipSelectorProps {
    label: string;
    options: ChipSelectorOption[];
    value: string | null;
    onChange: (value: string | null) => void;
    allowNull?: boolean;
    note?: string;
}

export function ChipSelector({
    label,
    options,
    value,
    onChange,
    allowNull,
    note
}: ChipSelectorProps) {
    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</label>
                {note && <span className="text-[10px] text-muted-foreground">{note}</span>}
            </div>
            <div className="flex flex-wrap gap-1.5">
                {options.map((option) => (
                    <button
                        key={option.value}
                        onClick={() => onChange(option.value)}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all ${value === option.value
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "bg-muted/50 hover:bg-muted text-foreground"
                            }`}
                    >
                        {option.label}
                    </button>
                ))}
                {allowNull && (
                    <button
                        onClick={() => onChange(null)}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all ${value === null
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "bg-muted/50 hover:bg-muted text-foreground"
                            }`}
                    >
                        默认
                    </button>
                )}
            </div>
        </div>
    );
}
