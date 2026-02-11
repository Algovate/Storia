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
    label?: string;
    value: string;
    options: CompactSelectOption[];
    onChange: (value: string) => void;
    disabled?: boolean;
    badge?: string;
    className?: string; // For the trigger button
    optionsClassName?: string; // For the dropdown container
}

export function CompactSelect({
    label,
    value,
    options,
    onChange,
    disabled,
    badge,
    className,
    optionsClassName,
}: CompactSelectProps) {
    const [isOpen, setIsOpen] = useState(false);
    const selected = options.find(o => o.value === value);

    return (
        <div className="relative">
            {(label || badge) && (
                <div className="flex items-center justify-between mb-1.5">
                    {label && (
                        <label className="text-xs font-medium text-muted-foreground tracking-wide">
                            {label}
                        </label>
                    )}
                    {badge && (
                        <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded">
                            {badge}
                        </span>
                    )}
                </div>
            )}
            <button
                type="button"
                onClick={() => !disabled && setIsOpen(!isOpen)}
                disabled={disabled}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-sm transition-all ${disabled
                    ? "bg-muted/60 text-muted-foreground cursor-not-allowed border-transparent"
                    : `bg-card hover:bg-muted/40 border-border shadow-sm hover:shadow-md ${isOpen ? "ring-1 ring-primary/20 border-primary/60" : ""
                    }`
                    } ${className || ""}`}
            >
                <div className="flex items-center gap-2">
                    <span className="truncate">{selected?.label || "选择..."}</span>
                    {selected?.badge && (
                        <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                            {selected.badge}
                        </span>
                    )}
                </div>
                <ChevronDown
                    className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
                />
            </button>
            {isOpen && !disabled && (
                <>
                    <div
                        className="fixed inset-0 z-40"
                        onClick={() => setIsOpen(false)}
                        aria-hidden="true"
                    />
                    <div className={`absolute z-50 mt-2 w-full bg-popover border border-border rounded-2xl shadow-xl ring-1 ring-black/5 max-h-60 overflow-auto py-1 ${optionsClassName || ""}`}>
                        {options.map(option => (
                            <button
                                type="button"
                                key={option.value}
                                onClick={() => {
                                    onChange(option.value);
                                    setIsOpen(false);
                                }}
                                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm text-left transition-colors ${value === option.value ? "bg-primary/5" : "hover:bg-muted/60"
                                    }`}
                            >
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="font-medium truncate">
                                            {option.label}
                                        </span>
                                        {option.badge && (
                                            <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded">
                                                {option.badge}
                                            </span>
                                        )}
                                    </div>
                                    {option.description && (
                                        <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                                            {option.description}
                                        </p>
                                    )}
                                </div>
                                {value === option.value && (
                                    <Check className="h-4 w-4 text-primary flex-shrink-0" />
                                )}
                            </button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
