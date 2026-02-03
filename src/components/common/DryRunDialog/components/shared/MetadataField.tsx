/**
 * Shared component for displaying a single metadata field
 */

import { cn } from "@/lib/infra/utils";

interface MetadataFieldProps {
    label: string;
    value?: string | null;
    variant?: 'default' | 'badge' | 'code';
    className?: string;
}

export function MetadataField({ label, value, variant = 'default', className }: MetadataFieldProps) {
    if (!value) return null;

    return (
        <div className={cn("flex items-center gap-1.5", className)}>
            <span className="text-muted-foreground">{label}:</span>
            {variant === 'badge' && (
                <code className="px-2 py-0.5 bg-background rounded font-medium">
                    {value}
                </code>
            )}
            {variant === 'code' && (
                <code className="px-2 py-0.5 bg-background rounded font-medium">
                    {value}
                </code>
            )}
            {variant === 'default' && (
                <span className="font-medium">{value}</span>
            )}
        </div>
    );
}
