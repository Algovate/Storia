"use client";

import { forwardRef } from "react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/infra/utils";

interface FilterOption<T extends string> {
    value: T;
    label: string;
}

interface FilterDropdownProps<T extends string> {
    options: FilterOption<T>[];
    value: T;
    onChange: (value: T) => void;
    isOpen: boolean;
    onToggle: () => void;
    buttonLabel: string;
    buttonVariant?: "default" | "outline";
    showActiveIndicator?: boolean;
    className?: string;
    menuWidth?: string;
}

export const FilterDropdown = forwardRef<HTMLDivElement, FilterDropdownProps<string>>(
    function FilterDropdown({
        options,
        value,
        onChange,
        isOpen,
        onToggle,
        buttonLabel,
        buttonVariant = "outline",
        showActiveIndicator = false,
        className,
        menuWidth = "w-48",
    }, ref) {
        const selectedOption = options.find(o => o.value === value);
        const isActive = showActiveIndicator && value !== "all";

        return (
            <div ref={ref} className={cn("relative", className)}>
                <Button
                    variant={isActive ? "default" : buttonVariant}
                    size="sm"
                    onClick={onToggle}
                    className="gap-2"
                >
                    <span className="hidden sm:inline">
                        {selectedOption?.label || buttonLabel}
                    </span>
                    {isActive && (
                        <span className="h-2 w-2 rounded-full bg-primary-foreground" />
                    )}
                </Button>
                {isOpen && (
                    <div className={cn(
                        "absolute right-0 top-full mt-2 bg-popover border rounded-lg shadow-lg z-50 py-1",
                        menuWidth
                    )}>
                        {options.map((option) => (
                            <button
                                key={option.value}
                                onClick={() => {
                                    onChange(option.value);
                                    onToggle();
                                }}
                                className={cn(
                                    "w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors",
                                    value === option.value && "bg-accent font-medium"
                                )}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        );
    }
);
