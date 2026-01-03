"use client";

import { useState } from "react";
import { ChevronDown, Check } from "lucide-react";

interface CompactSelectOption {
    value: string;
    label: string;
    badge?: string;
    description?: string;
}

interface CompactSelectProps {
    label: string;
    value: string;
    options: CompactSelectOption[];
    onChange: (value: string) => void;
    disabled?: boolean;
    badge?: string;
}

export function CompactSelect({
    label,
    value,
    options,
    onChange,
    disabled,
    badge
}: CompactSelectProps) {
    const [isOpen, setIsOpen] = useState(false);
    const selected = options.find(o => o.value === value);

    return (
        <div className="relative">
            <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</label>
                {badge && <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded">{badge}</span>}
            </div>
            <button
                onClick={() => !disabled && setIsOpen(!isOpen)}
                disabled={disabled}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-sm transition-all ${disabled
                    ? "bg-muted/50 text-muted-foreground cursor-not-allowed"
                    : "bg-background hover:bg-muted/50 border-input"
                    }`}
            >
                <div className="flex items-center gap-2">
                    <span>{selected?.label || "选择..."}</span>
                    {selected?.badge && (
                        <span className="text-[10px] bg-primary/20 text-primary px-1.5 py-0.5 rounded">{selected.badge}</span>
                    )}
                </div>
                <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </button>
            {isOpen && !disabled && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
                    <div className="absolute z-50 mt-1 w-full bg-popover border rounded-lg shadow-lg max-h-60 overflow-auto">
                        {options.map((option) => (
                            <button
                                key={option.value}
                                onClick={() => { onChange(option.value); setIsOpen(false); }}
                                className={`w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-muted/50 text-left ${value === option.value ? "bg-primary/10" : ""}`}
                            >
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span>{option.label}</span>
                                        {option.badge && (
                                            <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded">{option.badge}</span>
                                        )}
                                    </div>
                                    {option.description && (
                                        <p className="text-xs text-muted-foreground mt-0.5">{option.description}</p>
                                    )}
                                </div>
                                {value === option.value && <Check className="h-4 w-4 text-primary" />}
                            </button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
