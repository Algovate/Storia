"use client";

import Link from "next/link";
import { Play, Plus, Layers } from "lucide-react";

interface QuickAction {
    label: string;
    description: string;
    icon: React.ElementType;
    href: string;
    gradient: string;
}

interface QuickActionsProps {
    latestProjectId?: string;
}

export function QuickActions({ latestProjectId }: QuickActionsProps) {
    const actions: QuickAction[] = [
        {
            label: "继续创作",
            description: latestProjectId ? "回到最近的项目" : "开始新项目",
            icon: Play,
            href: latestProjectId ? `/projects/${latestProjectId}?redirect=true` : "/projects/new",
            gradient: "from-green-500/20 to-emerald-500/20",
        },
        {
            label: "创建新项目",
            description: "开始新的漫画故事",
            icon: Plus,
            href: "/projects/new",
            gradient: "from-primary/20 to-blue-500/20",
        },
        {
            label: "浏览系列",
            description: "管理您的系列作品",
            icon: Layers,
            href: "#series-section",
            gradient: "from-purple-500/20 to-pink-500/20",
        },
    ];

    return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {actions.map((action, index) => (
                <Link
                    key={action.label}
                    href={action.href}
                    className="group relative animate-in-up"
                    style={{ animationDelay: `${(index + 1) * 100}ms` }}
                >
                    <div className={`quick-action-card glass-card rounded-xl p-4 md:p-5 h-full bg-gradient-to-br ${action.gradient}`}>
                        {/* Icon */}
                        <div className="h-10 w-10 rounded-lg gradient-primary flex items-center justify-center mb-3 group-hover:glow-sm transition-shadow">
                            <action.icon className="h-5 w-5 text-white" />
                        </div>

                        {/* Text */}
                        <h3 className="font-semibold text-sm md:text-base mb-1 group-hover:text-primary transition-colors">
                            {action.label}
                        </h3>
                        <p className="text-muted-foreground text-xs md:text-sm">
                            {action.description}
                        </p>

                        {/* Hover indicator */}
                        <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                            <div className="h-2 w-2 rounded-full bg-primary animate-pulse-slow" />
                        </div>
                    </div>
                </Link>
            ))}
        </div>
    );
}
