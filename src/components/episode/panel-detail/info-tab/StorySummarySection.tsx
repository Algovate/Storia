"use client";

import { BookOpen } from "lucide-react";
import { Card, CardContent } from "@/components/ui";

interface StorySummarySectionProps {
    storySummary?: string | null;
}

export function StorySummarySection({ storySummary }: StorySummarySectionProps) {
    if (!storySummary || storySummary.trim() === "") {
        return null;
    }

    return (
        <Card className="border-border/50 bg-gradient-to-br from-amber-50/50 to-orange-50/30 dark:from-amber-950/20 dark:to-orange-950/10">
            <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                    <BookOpen className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <h4 className="text-xs font-semibold text-foreground">故事概要</h4>
                </div>
                <div className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">
                    {storySummary}
                </div>
            </CardContent>
        </Card>
    );
}
