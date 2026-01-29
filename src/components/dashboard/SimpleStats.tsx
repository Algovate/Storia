"use client";

import { BookOpen, Layers, ImageIcon, Users } from "lucide-react";

interface SimpleStatsProps {
    stats: {
        totalEpisodes: number;
        inProgressCount: number;
        completedCount: number;
        totalPanels: number;
        totalCharacters: number;
    };
    seriesCount: number;
}

export function SimpleStats({ stats, seriesCount }: SimpleStatsProps) {
    const items = [
        {
            label: "总剧集",
            value: stats.totalEpisodes,
            icon: BookOpen,
            desc: `${stats.inProgressCount} 进行中`,
            tone: "text-sky-600 bg-sky-500/10",
        },
        {
            label: "系列世界观",
            value: seriesCount,
            icon: Layers,
            desc: "已设定世界观",
            tone: "text-emerald-600 bg-emerald-500/10",
        },
        {
            label: "总分镜",
            value: stats.totalPanels,
            icon: ImageIcon,
            desc: "已生成画面",
            tone: "text-amber-600 bg-amber-500/10",
        },
        {
            label: "角色库",
            value: stats.totalCharacters,
            icon: Users,
            desc: "已注册角色",
            tone: "text-rose-600 bg-rose-500/10",
        },
    ];

    return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {items.map((item) => (
                <div
                    key={item.label}
                    className="relative overflow-hidden rounded-2xl border bg-card/60 p-4 transition-all duration-300 hover:border-primary/30 hover:bg-card/80"
                >
                    <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-primary/10 blur-2xl" />
                    <div className="relative flex items-center justify-between gap-4">
                        <div className="space-y-1">
                            <p className="text-xs text-muted-foreground">{item.label}</p>
                            <div className="text-2xl font-semibold font-serif leading-none">
                                {item.value}
                            </div>
                            <p className="text-xs text-muted-foreground">{item.desc}</p>
                        </div>
                        <div className={`h-11 w-11 rounded-2xl flex items-center justify-center ${item.tone}`}>
                            <item.icon className="h-5 w-5" />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
