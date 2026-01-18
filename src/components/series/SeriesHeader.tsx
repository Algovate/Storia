"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { UnifiedTopBar, TopBarDivider, Branding } from "@/components/layout";
import { UserMenu } from "@/components/auth/UserMenu";

export type SeriesMode = "planning" | "assets" | "settings";

interface SeriesHeaderProps {
    seriesName: string;
    onDelete?: () => void;
    currentMode?: SeriesMode;
    onModeChange?: (mode: SeriesMode) => void;
}

export function SeriesHeader({ seriesName, onDelete, currentMode = "planning", onModeChange }: SeriesHeaderProps) {
    const modeSwitcher = (
        <div className="flex items-center bg-muted/50 p-1 rounded-lg border border-border/50">
            <Button
                variant={currentMode === "planning" ? "secondary" : "ghost"}
                size="sm"
                className={`h-7 px-3 text-xs font-medium ${currentMode === "planning" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-background/50"}`}
                onClick={() => onModeChange?.("planning")}
            >
                规划工作台
            </Button>
            <Button
                variant={currentMode === "assets" ? "secondary" : "ghost"}
                size="sm"
                className={`h-7 px-3 text-xs font-medium ${currentMode === "assets" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-background/50"}`}
                onClick={() => onModeChange?.("assets")}
            >
                资源库
            </Button>
            <Button
                variant={currentMode === "settings" ? "secondary" : "ghost"}
                size="sm"
                className={`h-7 px-3 text-xs font-medium ${currentMode === "settings" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-background/50"}`}
                onClick={() => onModeChange?.("settings")}
            >
                系列设置
            </Button>
        </div>
    );

    const leftContent = (
        <div className="flex items-center gap-4">
            <div className="flex items-center">
                <Branding variant="compact" className="mr-3" />
                <TopBarDivider />
                <span className="font-medium text-sm truncate max-w-[150px] hidden sm:block">
                    {seriesName}
                </span>
            </div>
            {modeSwitcher}
        </div>
    );

    const rightContent = (
        <div className="flex items-center space-x-2">
            {onDelete && (currentMode === "settings") && (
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
            <div className="pl-2 border-l border-border/50 ml-2">
                <UserMenu />
            </div>
        </div>
    );

    return (
        <UnifiedTopBar
            left={leftContent}
            right={rightContent}
        />
    );
}
