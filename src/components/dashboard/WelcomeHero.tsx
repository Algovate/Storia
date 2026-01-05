"use client";

import { BookOpen, TrendingUp, CheckCircle2, ImageIcon, Users, Zap } from "lucide-react";
import { StatPill } from "./StatPill";

interface WelcomeHeroProps {
    totalProjects: number;
    inProgressCount: number;
    completedCount: number;
    totalPanels: number;
    totalCharacters: number;
}

const STAT_CONFIG = [
    { key: "projects", label: "项目总数", icon: BookOpen, color: "text-primary", background: "from-primary/20 via-primary/5 to-blue-500/10" },
    { key: "inProgress", label: "进行中", icon: TrendingUp, color: "text-amber-400", background: "from-amber-400/25 via-orange-500/10 to-primary/5" },
    { key: "completed", label: "已完成", icon: CheckCircle2, color: "text-emerald-400", background: "from-emerald-400/25 via-emerald-400/10 to-primary/5" },
    { key: "panels", label: "分镜数", icon: ImageIcon, color: "text-sky-400", background: "from-sky-400/25 via-blue-500/10 to-primary/5" },
    { key: "characters", label: "角色数", icon: Users, color: "text-violet-400", background: "from-purple-400/25 via-fuchsia-500/10 to-primary/5" },
] as const;

export function WelcomeHero({
    totalProjects,
    inProgressCount,
    completedCount,
    totalPanels,
    totalCharacters,
}: WelcomeHeroProps) {
    const statValues: Record<string, number> = {
        projects: totalProjects,
        inProgress: inProgressCount,
        completed: completedCount,
        panels: totalPanels,
        characters: totalCharacters,
    };

    const completionRate = totalProjects > 0 ? Math.round((completedCount / totalProjects) * 100) : 0;
    const activeRate = totalProjects > 0 ? Math.round((inProgressCount / totalProjects) * 100) : 0;

    return (
        <div className="relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/10 via-background to-background shadow-[0_20px_60px_-24px_rgba(124,58,237,0.45)]">
            <div className="absolute inset-0 opacity-70 gradient-mesh" />
            <div className="absolute -right-12 -top-16 h-52 w-52 rounded-full bg-primary/15 blur-3xl" />

            <div className="relative grid gap-8 md:grid-cols-[1.35fr,1fr] p-6 md:p-10 items-center">
                <div className="space-y-6">
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                        创作指挥台
                    </div>

                    <div className="space-y-3">
                        <h1 className="text-2xl md:text-3xl font-bold leading-tight">
                            让故事流转成 <span className="gradient-text">连续分镜</span>
                        </h1>
                        <p className="text-sm md:text-base text-muted-foreground max-w-2xl">
                            统一查看项目、分镜与角色的状态，让每一次生成都更像导演决策而不是随机灵感。
                        </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {STAT_CONFIG.map((stat, index) => (
                            <StatPill
                                key={stat.key}
                                label={stat.label}
                                value={statValues[stat.key]}
                                icon={stat.icon}
                                color={stat.color}
                                background={stat.background}
                                animationDelay={index * 80}
                            />
                        ))}
                    </div>
                </div>

                <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-background/70 p-6 shadow-lg backdrop-blur">
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-blue-500/10" />

                    <div className="relative space-y-5">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <p className="text-[11px] uppercase text-muted-foreground tracking-[0.08em]">进度脉搏</p>
                                <h3 className="text-lg font-semibold">制作完成度</h3>
                            </div>
                            <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                                <Zap className="h-4 w-4" />
                                {completionRate}% 完成
                            </span>
                        </div>

                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted/40">
                            <div
                                className="h-full rounded-full bg-gradient-to-r from-primary via-blue-500 to-cyan-400 transition-all"
                                style={{ width: `${Math.min(completionRate, 100)}%` }}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <HeroStatCard
                                label="进行中"
                                value={inProgressCount}
                                helper={`${activeRate}% 占比`}
                                tone="emerald"
                            />
                            <HeroStatCard
                                label="资产规模"
                                value={`${totalCharacters} 角色`}
                                helper={`${totalPanels} 张分镜`}
                                tone="blue"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

interface HeroStatCardProps {
    label: string;
    value: number | string;
    helper: string;
    tone?: "emerald" | "blue";
}

function HeroStatCard({ label, value, helper, tone = "emerald" }: HeroStatCardProps) {
    const toneClasses =
        tone === "emerald"
            ? "from-emerald-500/10 to-emerald-500/5 border-emerald-500/20"
            : "from-blue-500/10 to-blue-500/5 border-blue-500/20";

    return (
        <div className={`relative overflow-hidden rounded-xl border bg-gradient-to-br ${toneClasses} p-4`}>
            <div className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">{label}</div>
            <div className="mt-2 flex items-baseline justify-between">
                <span className="text-xl font-semibold">{value}</span>
                <span className="text-xs text-muted-foreground">{helper}</span>
            </div>
        </div>
    );
}
