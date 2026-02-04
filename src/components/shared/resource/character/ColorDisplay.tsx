import React from "react";

interface ColorDisplayProps {
    colors: string | null | undefined;
}

export function ColorDisplay({ colors }: ColorDisplayProps) {
    if (!colors) return null;

    try {
        // Try to parse as JSON
        const parsedColors = JSON.parse(colors);
        if (typeof parsedColors === 'object' && parsedColors !== null) {
            return (
                <div className="flex gap-2 mt-1">
                    {Object.entries(parsedColors).map(([key, value]) => (
                        <div key={key} className="flex flex-col items-center gap-1">
                            <div
                                className="w-8 h-8 rounded-full border border-border shadow-sm"
                                style={{ backgroundColor: value as string }}
                                title={`${key}: ${value}`}
                            />
                            <span className="text-[8px] text-muted-foreground uppercase">{key}</span>
                        </div>
                    ))}
                </div>
            );
        }
    } catch (e) {
        // Not JSON, fall through to text render
    }

    return <p className="text-xs text-foreground/80 leading-relaxed">{colors}</p>;
}
