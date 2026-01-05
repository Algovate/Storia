"use client";

import Link from "next/link";
import { Button, Card, CardContent } from "@/components/ui";
import { Plus, LucideIcon } from "lucide-react";

interface EmptyStateProps {
    icon: LucideIcon;
    title: string;
    description: string;
    actionLabel?: string;
    actionHref?: string;
    onAction?: () => void;
    className?: string;
}

/**
 * Reusable empty state component with consistent styling
 */
export function EmptyState({
    icon: Icon,
    title,
    description,
    actionLabel,
    actionHref,
    onAction,
    className = "",
}: EmptyStateProps) {
    const actionButton = actionLabel && (
        <Button
            onClick={onAction}
            className="gradient-primary text-white hover:opacity-90 transition-opacity"
        >
            <Plus className="h-4 w-4 mr-1" />
            {actionLabel}
        </Button>
    );

    return (
        <Card className={`border-2 border-dashed border-primary/20 bg-gradient-to-br from-primary/5 to-transparent ${className}`}>
            <CardContent className="py-12 md:py-16 text-center">
                <div className="mb-4 h-14 w-14 md:h-16 md:w-16 rounded-xl gradient-primary flex items-center justify-center mx-auto glow-sm">
                    <Icon className="h-7 w-7 md:h-8 md:w-8 text-white" />
                </div>
                <h3 className="text-lg md:text-xl font-medium mb-2">{title}</h3>
                <p className="text-sm text-muted-foreground mb-6 max-w-sm mx-auto">
                    {description}
                </p>
                {actionHref ? (
                    <Link href={actionHref}>{actionButton}</Link>
                ) : (
                    actionButton
                )}
            </CardContent>
        </Card>
    );
}
