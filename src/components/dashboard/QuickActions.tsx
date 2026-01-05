"use client";

import Link from "next/link";
import { Play, Plus, Layers, ArrowUpRight } from "lucide-react";
import type { ElementType } from "react";

interface QuickAction {
    label: string;
    description: string;
    icon: ElementType;
    href: string;
    gradient: string;
    tag: string;
}

interface QuickActionsProps {
    latestProjectId?: string;
}

export function QuickActions({ latestProjectId }: QuickActionsProps) {
    const actions: QuickAction[] = [
        {
            label: "继续创作",
            description: latestProjectId ? "快速拾起最近的分镜迭代" : "用一个新项目启动灵感",
            icon: Play,
            href: latestProjectId ? `/projects/${latestProjectId}?redirect=true` : "/projects/new",
            gradient: "from-emerald-400/20 via-emerald-500/10 to-emerald-500/5",
            tag: "优先",
        },
        {
            label: "创建新项目",
            description: "立刻规划一条全新的故事线和镜头语法",
            icon: Plus,
            href: "/projects/new",
            gradient: "from-primary/20 via-blue-500/10 to-blue-500/5",
            tag: "新建",
        },
        {
            label: "浏览系列",
            description: "在系列层面统一角色、场景和风格设置",
            icon: Layers,
            href: "#series-section",
            gradient: "from-purple-500/20 via-fuchsia-500/10 to-pink-500/5",
            tag: "基线",
        },
    ];

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-full">
            {actions.map((action, index) => (
                <Link
                    key={action.label}
                    href={action.href}
                    className="group relative h-full overflow-hidden rounded-2xl border border-white/10 bg-background/70 p-5 shadow-sm backdrop-blur animate-in-up transition-all hover:-translate-y-1"
                    style={{ animationDelay: `${(index + 1) * 120}ms` }}
                >
                    <div className={`absolute inset-0 bg-gradient-to-br ${action.gradient} opacity-90`} />
                    <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-white/10 via-white/0 to-transparent" />

                    <div className="relative flex h-full flex-col gap-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="h-11 w-11 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center shadow-sm">
                                    <action.icon className="h-5 w-5 text-white" />
                                </div>
                                <div>
                                    <p className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">{action.tag}</p>
                                    <h3 className="text-base md:text-lg font-semibold text-foreground">{action.label}</h3>
                                </div>
                            </div>
                            <div className="h-9 w-9 rounded-full bg-white/10 border border-white/10 flex items-center justify-center text-primary transition-transform group-hover:translate-x-1">
                                <ArrowUpRight className="h-4 w-4" />
                            </div>
                        </div>

                        <p className="text-sm text-muted-foreground leading-relaxed">
                            {action.description}
                        </p>

                        <div className="mt-auto flex items-center justify-between text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-2">
                                <span className="h-2 w-2 rounded-full bg-primary animate-pulse-slow" />
                                快速跳转
                            </span>
                            <span className="inline-flex items-center gap-1 text-primary">
                                前往
                                <ArrowUpRight className="h-4 w-4" />
                            </span>
                        </div>
                    </div>
                </Link>
            ))}
        </div>
    );
}
