"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookText, LayoutGrid, Home, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui";
import { useEffect } from "react";

interface ProjectHeaderProps {
    projectId: string;
    projectName?: string;
    className?: string;
}

export function ProjectHeader({ projectId, projectName, className }: ProjectHeaderProps) {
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
        document.title = `${activeTab.label} - AI 漫画创作助手`;
    }, [pathname]);

    return (
        <div className={cn("sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60", className)}>
            <div className="flex h-14 items-center px-4 sm:px-6">
                {/* Left: Back and Project Name */}
                <div className="flex items-center mr-8">
                    <Link href="/" className="mr-3">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
                            <Home className="h-4 w-4" />
                        </Button>
                    </Link>
                    <div className="h-4 w-px bg-border mr-3 hidden sm:block" />
                    <span className="font-medium text-sm truncate max-w-[200px] hidden sm:block">
                        {projectName || "项目"}
                    </span>
                </div>

                {/* Center: Navigation Tabs */}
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

                {/* Right: Actions (Placeholder for now) */}
                <div className="ml-auto flex items-center space-x-2">
                    {/* Add global project actions here if needed */}
                </div>
            </div>
        </div>
    );
}
