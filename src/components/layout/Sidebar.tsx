"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import {
    BookText,
    Users,
    LayoutGrid,
    Download,
    ChevronRight,
    ChevronLeft,
    Check,
    Circle,
    Loader2,
} from "lucide-react";
import type { IconName, EntityNavigationStep } from "@/lib/navigation";

const iconMap: Record<IconName, React.ComponentType<{ className?: string }>> = {
    BookText,
    Users,
    LayoutGrid,
    Download,
};

interface SidebarStep extends EntityNavigationStep { }

interface SidebarProps {
    projectId: string;
    steps: SidebarStep[];
    className?: string;
}

export function Sidebar({ projectId, steps, className }: SidebarProps) {
    const pathname = usePathname();
    const [isCollapsed, setIsCollapsed] = useState(false);

    // Load collapsed state from localStorage
    useEffect(() => {
        const saved = localStorage.getItem("sidebar-collapsed");
        if (saved !== null) {
            setIsCollapsed(JSON.parse(saved));
        }
    }, []);

    // Save collapsed state to localStorage
    const toggleCollapse = () => {
        const newState = !isCollapsed;
        setIsCollapsed(newState);
        localStorage.setItem("sidebar-collapsed", JSON.stringify(newState));
    };

    // Calculate progress
    const completedCount = steps.filter((s) => s.status === "completed").length;
    const totalCount = steps.length;
    const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

    return (
        <aside
            className={cn(
                "hidden lg:flex flex-col border-r bg-card/50 backdrop-blur-sm flex-shrink-0 transition-all duration-300 ease-out",
                isCollapsed ? "w-[72px]" : "w-64",
                className
            )}
        >
            <div className="sticky top-16 h-[calc(100vh-4rem)] flex flex-col">
                {/* Collapse toggle */}
                <div className={cn(
                    "flex items-center border-b px-3 h-12",
                    isCollapsed ? "justify-center" : "justify-between"
                )}>
                    {!isCollapsed && (
                        <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1.5">
                                <div className={cn(
                                    "h-1.5 w-1.5 rounded-full transition-colors",
                                    progress >= 25 ? "bg-primary" : "bg-muted-foreground/30"
                                )} />
                                <div className={cn(
                                    "h-1.5 w-1.5 rounded-full transition-colors",
                                    progress >= 50 ? "bg-primary" : "bg-muted-foreground/30"
                                )} />
                                <div className={cn(
                                    "h-1.5 w-1.5 rounded-full transition-colors",
                                    progress >= 75 ? "bg-primary" : "bg-muted-foreground/30"
                                )} />
                                <div className={cn(
                                    "h-1.5 w-1.5 rounded-full transition-colors",
                                    progress >= 100 ? "bg-primary" : "bg-muted-foreground/30"
                                )} />
                            </div>
                            <span className="text-xs text-muted-foreground font-medium">
                                {completedCount}/{totalCount}
                            </span>
                        </div>
                    )}
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={toggleCollapse}
                        className="h-8 w-8 hover:bg-accent"
                        title={isCollapsed ? "展开侧边栏" : "收缩侧边栏"}
                    >
                        {isCollapsed ? (
                            <ChevronRight className="h-4 w-4" />
                        ) : (
                            <ChevronLeft className="h-4 w-4" />
                        )}
                    </Button>
                </div>

                {/* Navigation items */}
                <nav className="flex-1 py-3 px-2 space-y-1 overflow-y-auto">
                    {steps.map((step, index) => {
                        const isActive = pathname === step.href;
                        const Icon = iconMap[step.icon];
                        const isCompleted = step.status === "completed";
                        const isCurrent = step.status === "current";
                        const isDisabled = step.status === "disabled";

                        return (
                            <Link
                                key={step.id}
                                href={isDisabled ? "#" : step.href}
                                className={cn(
                                    "group relative flex items-center rounded-lg transition-all duration-200",
                                    isCollapsed ? "justify-center p-3" : "gap-3 px-3 py-2.5",
                                    isActive && "bg-accent",
                                    !isActive && !isDisabled && "hover:bg-accent/50",
                                    isDisabled && "opacity-40 cursor-not-allowed pointer-events-none"
                                )}
                                title={isCollapsed ? `${step.title} - ${step.description}` : undefined}
                                onClick={(e) => isDisabled && e.preventDefault()}
                            >
                                {/* Status indicator line (left edge) */}
                                {isActive && (
                                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-6 bg-primary rounded-r-full" />
                                )}

                                {/* Icon with status */}
                                <div className="relative flex-shrink-0">
                                    <div
                                        className={cn(
                                            "flex items-center justify-center rounded-lg transition-all duration-200",
                                            "h-9 w-9",
                                            isCompleted && "bg-green-500/15",
                                            isCurrent && "bg-primary/15",
                                            !isCompleted && !isCurrent && "bg-muted"
                                        )}
                                    >
                                        <Icon
                                            className={cn(
                                                "h-4 w-4 transition-colors",
                                                isCompleted && "text-green-600 dark:text-green-400",
                                                isCurrent && "text-primary",
                                                !isCompleted && !isCurrent && "text-muted-foreground"
                                            )}
                                        />
                                    </div>
                                    {/* Status badge */}
                                    <div
                                        className={cn(
                                            "absolute -top-0.5 -right-0.5 flex items-center justify-center rounded-full",
                                            "h-4 w-4 border-2 border-card",
                                            isCompleted && "bg-green-500",
                                            isCurrent && "bg-primary",
                                            !isCompleted && !isCurrent && "bg-muted-foreground/30"
                                        )}
                                    >
                                        {isCompleted ? (
                                            <Check className="h-2.5 w-2.5 text-white" />
                                        ) : isCurrent ? (
                                            <Loader2 className="h-2.5 w-2.5 text-white animate-spin" />
                                        ) : (
                                            <Circle className="h-2 w-2 text-muted-foreground/50" />
                                        )}
                                    </div>
                                </div>

                                {/* Text content */}
                                {!isCollapsed && (
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between">
                                            <span
                                                className={cn(
                                                    "text-sm font-medium truncate transition-colors",
                                                    isActive ? "text-foreground" : "text-foreground/80",
                                                    isDisabled && "text-muted-foreground"
                                                )}
                                            >
                                                {step.title}
                                            </span>
                                            {isActive && (
                                                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                                            )}
                                        </div>
                                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                                            {step.description}
                                        </p>
                                    </div>
                                )}
                            </Link>
                        );
                    })}
                </nav>

                {/* Footer with quick info (collapsed: hidden) */}
                {!isCollapsed && (
                    <div className="border-t px-3 py-3">
                        <div className="flex items-center gap-2">
                            <div className="h-1.5 flex-1 bg-muted rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-primary to-primary/70 transition-all duration-500 rounded-full"
                                    style={{ width: `${progress}%` }}
                                />
                            </div>
                            <span className="text-xs text-muted-foreground whitespace-nowrap">
                                {Math.round(progress)}%
                            </span>
                        </div>
                    </div>
                )}
            </div>
        </aside>
    );
}
