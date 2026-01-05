"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookText, LayoutGrid, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEffect } from "react";
import { UnifiedTopBar, TopBarDivider, Branding } from "@/components/layout";

interface ProjectHeaderProps {
    projectId: string;
    projectName?: string;
    seriesId?: string;
    seriesName?: string;
    className?: string;
}

export function ProjectHeader({ projectId, projectName, seriesId, seriesName, className }: ProjectHeaderProps) {
    const pathname = usePathname();

    const tabs = [
        {
            id: "story",
            label: "故事工坊",
            href: `/projects/${projectId}/story`,
            icon: BookText,
            active: pathname.includes("/story"),
        },
        {
            id: "panels",
            label: "创作工坊",
            href: `/projects/${projectId}/panels`,
            icon: LayoutGrid,
            active: pathname.includes("/panels"),
        },
        {
            id: "settings",
            label: "设置",
            href: `/projects/${projectId}/settings`,
            icon: Settings,
            active: pathname.includes("/settings"),
        },
    ];

    useEffect(() => {
        const activeTab = tabs.find((tab) => tab.active);
        if (!activeTab) {
            return;
        }
        document.title = `${activeTab.label} - Storia`;
    }, [pathname]);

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
                    {projectName || "项目"}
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
        // Placeholder for future global project actions
        <div className="flex items-center space-x-2">

        </div>
    );

    return (
        <UnifiedTopBar
            left={leftContent}
            right={rightContent}
            className={className}
        />
    );
}

