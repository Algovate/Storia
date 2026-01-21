"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { UnifiedTopBar, TopBarDivider, Branding } from "@/components/layout";
import { UserMenu } from "@/components/auth/UserMenu";

export interface BreadcrumbItem {
    label: string;
    href?: string;
}

interface SeriesHeaderProps {
    seriesName: string;
    onDelete?: () => void;
    breadcrumbs?: BreadcrumbItem[];
    // Deprecated props kept for compatibility if needed, but unused in new design
    currentMode?: string;
    onModeChange?: (mode: any) => void;
    // New props
    series?: any; // To support the page passing full series if needed in future, currently just name used
    onRefresh?: () => void;
}

export function SeriesHeader({ seriesName, onDelete, breadcrumbs = [] }: SeriesHeaderProps) {
    const leftContent = (
        <div className="flex items-center gap-4">
            <div className="flex items-center">
                <Branding variant="compact" className="mr-3" />
                <TopBarDivider />
                <div className="flex items-center gap-2 text-sm">
                    {breadcrumbs.length > 0 ? (
                        breadcrumbs.map((item, index) => (
                            <div key={index} className="flex items-center">
                                {index > 0 && <span className="mx-2 text-muted-foreground">/</span>}
                                {item.href ? (
                                    <Link href={item.href} className="hover:text-foreground text-muted-foreground transition-colors">
                                        {item.label}
                                    </Link>
                                ) : (
                                    <span className="font-medium text-foreground">{item.label}</span>
                                )}
                            </div>
                        ))
                    ) : (
                        <span className="font-medium text-foreground">{seriesName}</span>
                    )}
                </div>
            </div>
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
