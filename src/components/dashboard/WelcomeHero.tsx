"use client";

import { BookOpen, TrendingUp, CheckCircle2, ImageIcon, Users } from "lucide-react";
import { StatPill } from "./StatPill";

interface WelcomeHeroProps {
    totalProjects: number;
    inProgressCount: number;
    completedCount: number;
    totalPanels: number;
    totalCharacters: number;
}

const STAT_CONFIG = [
    { key: "projects", label: "项目", icon: BookOpen, color: "text-primary" },
    { key: "inProgress", label: "进行中", icon: TrendingUp, color: "text-yellow-500" },
    { key: "completed", label: "已完成", icon: CheckCircle2, color: "text-green-500" },
    { key: "panels", label: "分镜", icon: ImageIcon, color: "text-blue-500" },
    { key: "characters", label: "角色", icon: Users, color: "text-purple-500" },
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

    return (
        <div className="relative rounded-2xl overflow-hidden hero-mesh">
            {/* Background gradient */}
            <div className="absolute inset-0 gradient-primary-subtle opacity-50" />

            {/* Content */}
            <div className="relative z-10 px-6 py-8 md:px-8 md:py-10">
                {/* Greeting */}
                <div className="mb-6">
                    <h1 className="text-2xl md:text-3xl font-bold mb-2">
                        <span className="gradient-text">欢迎回来</span> 👋
                    </h1>
                    <p className="text-muted-foreground text-sm md:text-base">
                        管理您的所有漫画创作。创建新故事，或继续编辑现有作品。
                    </p>
                </div>

                {/* Stats pills */}
                <div className="flex flex-wrap gap-2 md:gap-3">
                    {STAT_CONFIG.map((stat, index) => (
                        <StatPill
                            key={stat.key}
                            label={stat.label}
                            value={statValues[stat.key]}
                            icon={stat.icon}
                            color={stat.color}
                            animationDelay={index * 100}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}
