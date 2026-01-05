"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { UnifiedTopBar, TopBarDivider, Branding } from "@/components/layout";

interface SeriesHeaderProps {
    seriesName: string;
    onDelete?: () => void;
}

export function SeriesHeader({ seriesName, onDelete }: SeriesHeaderProps) {
    const leftContent = (
        <div className="flex items-center">
            <Branding variant="compact" className="mr-3" />
            <TopBarDivider />
            <span className="font-medium text-sm truncate max-w-[200px] hidden sm:block">
                {seriesName}
            </span>
            <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                系列
            </span>
        </div>
    );

    const rightContent = (
        <div className="flex items-center space-x-2">
            {onDelete && (
                <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={onDelete}
                    title="删除系列"
                >
                    <Trash2 className="h-4 w-4" />
                </Button>
            )}
        </div>
    );

    return (
        <UnifiedTopBar
            left={leftContent}
            right={rightContent}
        />
    );
}
