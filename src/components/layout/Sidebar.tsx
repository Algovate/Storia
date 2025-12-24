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
    Wand2,
    Download,
    ChevronRight,
    ChevronLeft,
    CheckCircle2,
    Circle,
    BookOpen,
    Sparkles,
} from "lucide-react";

type IconName = "BookText" | "Users" | "LayoutGrid" | "Wand2" | "Download" | "BookOpen" | "Sparkles";

const iconMap: Record<IconName, React.ComponentType<{ className?: string }>> = {
    BookText,
    Users,
    LayoutGrid,
    Wand2,
    Download,
    BookOpen,
    Sparkles,
};

interface SidebarStep {
    id: string;
    title: string;
    description: string;
    icon: IconName;
    href: string;
    status: "completed" | "current" | "pending" | "disabled";
}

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
                "hidden lg:block border-r bg-gradient-to-b from-background via-background to-muted/30 flex-shrink-0 transition-all duration-300 shadow-sm",
                isCollapsed ? "w-20" : "w-72",
                className
            )}
        >
            <div className="sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto">
                <nav className={cn("p-6 space-y-2", isCollapsed && "px-3")}>
                    {/* Header with progress */}
                    <div className={cn("mb-6", isCollapsed && "mb-4")}>
                        {!isCollapsed ? (
                            <>
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-sm font-bold text-foreground tracking-tight">
                                        工作流程
                                    </h2>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={toggleCollapse}
                                        className="h-7 w-7 hover:bg-muted"
                                        title="收缩侧边栏"
                                    >
                                        <ChevronLeft className="h-4 w-4" />
                                    </Button>
                                </div>
                                {/* Progress overview */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="text-muted-foreground">进度</span>
                                        <span className="font-semibold text-foreground">
                                            {completedCount} / {totalCount}
                                        </span>
                                    </div>
                                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-primary to-primary/80 transition-all duration-500 rounded-full"
                                            style={{ width: `${progress}%` }}
                                        />
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="flex justify-center mb-4">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={toggleCollapse}
                                    className="h-7 w-7 hover:bg-muted"
                                    title="展开侧边栏"
                                >
                                    <ChevronRight className="h-4 w-4" />
                                </Button>
                            </div>
                        )}
                    </div>

                    {/* Steps */}
                    <div className="relative">
                        {steps.map((step, index) => {
                            const isActive = pathname === step.href;
                            const Icon = iconMap[step.icon];
                            const isLast = index === steps.length - 1;
                            const isCompleted = step.status === "completed";
                            const isCurrent = step.status === "current";
                            const isPending = step.status === "pending";
                            const isDisabled = step.status === "disabled";

                            return (
                                <div key={step.id} className="relative">
                                    {/* Connection line */}
                                    {!isLast && !isCollapsed && (
                                        <div
                                            className={cn(
                                                "absolute left-6 top-12 w-0.5 transition-colors",
                                                isCompleted
                                                    ? "bg-green-500"
                                                    : index < steps.findIndex((s) => s.status === "current" || s.status === "pending")
                                                      ? "bg-green-500"
                                                      : "bg-muted"
                                            )}
                                            style={{ height: "calc(100% + 0.5rem)" }}
                                        />
                                    )}

                                    <Link
                                        href={isDisabled ? "#" : step.href}
                                        className={cn(
                                            "group flex items-center rounded-xl text-sm font-medium transition-all duration-200 relative",
                                            isCollapsed ? "justify-center px-2 py-3" : "gap-3 px-3 py-3",
                                            "hover:bg-accent/50 hover:shadow-sm",
                                            isActive && "bg-accent shadow-md",
                                            isDisabled && "opacity-40 cursor-not-allowed pointer-events-none"
                                        )}
                                        title={isCollapsed ? step.title : undefined}
                                    >
                                        {/* Step number and icon container */}
                                        <div className="relative flex-shrink-0">
                                            <div
                                                className={cn(
                                                    "flex items-center justify-center rounded-xl transition-all duration-200",
                                                    isCollapsed ? "h-10 w-10" : "h-10 w-10",
                                                    isCompleted &&
                                                        "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400 shadow-sm",
                                                    isCurrent &&
                                                        "bg-primary text-primary-foreground shadow-lg ring-2 ring-primary/20 animate-pulse",
                                                    isPending &&
                                                        "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
                                                    isDisabled && "bg-muted text-muted-foreground"
                                                )}
                                            >
                                                {isCompleted ? (
                                                    <CheckCircle2 className="h-5 w-5" />
                                                ) : (
                                                    <Icon className="h-5 w-5" />
                                                )}
                                            </div>
                                            {/* Step number badge */}
                                            {!isCollapsed && (
                                                <div
                                                    className={cn(
                                                        "absolute -top-1 -right-1 h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold transition-colors",
                                                        isCompleted
                                                            ? "bg-green-500 text-white"
                                                            : isCurrent
                                                              ? "bg-primary text-primary-foreground"
                                                              : "bg-muted text-muted-foreground"
                                                    )}
                                                >
                                                    {index + 1}
                                                </div>
                                            )}
                                        </div>

                                        {!isCollapsed && (
                                            <>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-semibold text-foreground truncate">
                                                            {step.title}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                                                        {step.description}
                                                    </p>
                                                </div>
                                                {isActive && (
                                                    <div className="flex-shrink-0">
                                                        <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                                                    </div>
                                                )}
                                            </>
                                        )}

                                        {/* Active indicator for collapsed state */}
                                        {isCollapsed && isActive && (
                                            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-primary rounded-r-full shadow-sm" />
                                        )}
                                    </Link>
                                </div>
                            );
                        })}
                    </div>
                </nav>
            </div>
        </aside>
    );
}
