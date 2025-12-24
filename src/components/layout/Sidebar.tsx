"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
    BookText,
    Users,
    LayoutGrid,
    Wand2,
    Download,
    ChevronRight,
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

    return (
        <aside className={cn("hidden lg:block w-64 border-r bg-muted/30 flex-shrink-0", className)}>
            <div className="sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto">
                <nav className="p-4 space-y-1">
                    <div className="px-3 py-2 mb-4">
                        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                            工作流程
                        </h2>
                    </div>
                    {steps.map((step, index) => {
                        const isActive = pathname === step.href;
                        const Icon = iconMap[step.icon];

                        return (
                            <Link
                                key={step.id}
                                href={step.status === "disabled" ? "#" : step.href}
                                className={cn(
                                    "group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                                    "hover:bg-accent hover:text-accent-foreground",
                                    isActive && "bg-accent text-accent-foreground",
                                    step.status === "disabled" && "opacity-50 cursor-not-allowed pointer-events-none"
                                )}
                            >
                                <div
                                    className={cn(
                                        "flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
                                        step.status === "completed" &&
                                            "bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-400",
                                        step.status === "current" &&
                                            "bg-primary-100 text-primary-600 dark:bg-primary-900 dark:text-primary-400",
                                        (step.status === "pending" || step.status === "disabled") &&
                                            "bg-muted text-muted-foreground"
                                    )}
                                >
                                    {step.status === "completed" ? (
                                        <CheckCircle2 className="h-4 w-4" />
                                    ) : (
                                        <Icon className="h-4 w-4" />
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs text-muted-foreground">
                                            {index + 1}
                                        </span>
                                        <span className="font-medium truncate">{step.title}</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                                        {step.description}
                                    </p>
                                </div>
                                {isActive && (
                                    <ChevronRight className="h-4 w-4 text-primary-500" />
                                )}
                            </Link>
                        );
                    })}
                </nav>
            </div>
        </aside>
    );
}

