"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookText, LayoutGrid, Settings } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { useEffect, useMemo } from "react";
import { UnifiedTopBar, TopBarDivider, Branding } from "@/components/layout";
import { UserMenu } from "@/components/auth/UserMenu";

interface EpisodeHeaderProps {
    episodeId: string;
    episodeName?: string;
    seriesId?: string;
    seriesName?: string;
    className?: string;
    center?: React.ReactNode;
    children?: React.ReactNode;
}

export function EpisodeHeader({ episodeId, episodeName, seriesId, seriesName, className, center, children }: EpisodeHeaderProps) {
    const pathname = usePathname();

    const tabs = useMemo(() => [
        {
            id: "story",
            label: "剧本编辑",
            href: `/episodes/${episodeId}/story`,
            icon: BookText,
            active: pathname.includes("/story"),
        },
        {
            id: "panels",
            label: "分镜制作",
            href: `/episodes/${episodeId}/panels`,
            icon: LayoutGrid,
            active: pathname.includes("/panels"),
        },
        {
            id: "settings",
            label: "设置",
            href: `/episodes/${episodeId}/settings`,
            icon: Settings,
            active: pathname.includes("/settings"),
        },
    ], [episodeId, pathname]);

    useEffect(() => {
        const activeTab = tabs.find((tab) => tab.active);
        if (!activeTab) {
            return;
        }
        document.title = `${activeTab.label} - 好剧工坊`;
    }, [pathname, tabs]);

    const leftContent = (
        <div className="flex items-center gap-4">
            <div className="flex items-center">
                <Branding variant="compact" className="mr-3" />

                {seriesId && seriesName && (
                    <>
                        <TopBarDivider />
                        <Link href={`/series/${seriesId}`} className="hover:underline hover:text-primary transition-colors">
                            <span className="font-medium text-sm text-muted-foreground hover:text-foreground hidden sm:block max-w-[150px] truncate">
                                {seriesName}
                            </span>
                        </Link>
                    </>
                )}

                <TopBarDivider />
                <span className="font-medium text-sm truncate max-w-[200px] text-foreground">
                    {episodeName || "剧集"}
                </span>
            </div>

            <nav className="flex items-center space-x-1">
                {tabs.map((tab) => (
                    <Link key={tab.id} href={tab.href}>
                        <div
                            className={cn(
                                "flex items-center px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
                                tab.active
                                    ? "bg-primary/10 text-primary"
                                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                            )}
                        >
                            <tab.icon className="mr-2 h-4 w-4" />
                            {tab.label}
                        </div>
                    </Link>
                ))}
            </nav>
        </div>
    );

    const rightContent = (
        <div className="flex items-center space-x-2">
            {children}
            <div className="pl-2 border-l border-border/50 ml-2">
                <UserMenu />
            </div>
        </div>
    );

    return (
        <UnifiedTopBar
            left={leftContent}
            center={center}
            right={rightContent}
            className={className}
        />
    );
}
