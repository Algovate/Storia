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
            desc: `${stats.inProgressCount} 进行中`
        },
        {
            label: "系列世界观",
            value: seriesCount,
            icon: Layers,
            desc: "已设定世界观"
        },
        {
            label: "总分镜",
            value: stats.totalPanels,
            icon: ImageIcon,
            desc: "已生成画面"
        },
        {
            label: "角色库",
            value: stats.totalCharacters,
            icon: Users,
            desc: "已注册角色"
        }
    ];

    return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {items.map((item) => (
                <div key={item.label} className="bg-card/50 border rounded-xl p-4 flex items-center gap-4 hover:bg-card/80 transition-colors">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                        <item.icon className="h-5 w-5" />
                    </div>
                    <div>
                        <div className="text-2xl font-semibold leading-none">{item.value}</div>
                        <div className="text-xs text-muted-foreground mt-1">{item.label}</div>
                    </div>
                </div>
            ))}
        </div>
    );
}
