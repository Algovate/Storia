"use client";

import { cn } from "@/lib/infra/utils";
import {
    LayoutDashboard,
    BookOpen,
    Users,
    Map,
    MapPin,
    Package,
    FileText,
    GitBranch,
    Film,
    Settings,
    ChevronLeft,
    ChevronRight,
    Search,
    Plus
} from "lucide-react";
import { useState } from "react";
import type { WorkflowStepState, WorkflowStepView } from "@/types/seriesWorkflow";

export type SeriesView =
    | "dashboard"
    | "bible-world"
    | "bible-theme"
    | "bible-rules"
    | "characters"
    | "locations"
    | "items"
    | "source"
    | "blueprint"
    | "planning"
    | "production"
    | "settings";

interface SeriesSidebarProps {
    currentView: SeriesView;
    onViewChange: (view: SeriesView) => void;
    isCollapsed: boolean;
    onToggleCollapse: () => void;
    workflowStepStates?: Partial<Record<WorkflowStepView, WorkflowStepState>>;
    onBlockedStepClick?: (view: WorkflowStepView, reason: string) => void;
}

interface NavGroup {
    title: string;
    items: {
        id: SeriesView;
        label: string;
        icon: any;
    }[];
}

const NAV_GROUPS: NavGroup[] = [
    {
        title: "概览",
        items: [
            { id: "dashboard", label: "工作台", icon: LayoutDashboard },
        ]
    },
    {
        title: "系列圣经 (Series Bible)",
        items: [
            { id: "bible-world", label: "世界观设定", icon: MapPin }, // Icon reused, can be Globe or similar if available
            { id: "bible-theme", label: "核心主题", icon: BookOpen },
            { id: "bible-rules", label: "叙事规则", icon: FileText },
        ]
    },
    {
        title: "资源库",
        items: [
            { id: "characters", label: "角色库", icon: Users },
            { id: "locations", label: "地点库", icon: MapPin },
            { id: "items", label: "物品库", icon: Package },
        ]
    },
    {
        title: "剧情策划 & 制片",
        items: [
            { id: "source", label: "原著内容", icon: FileText },
            { id: "blueprint", label: "剧本大纲", icon: Map }, // Icon to be updated if needed, MapPin reused or other
            { id: "planning", label: "分集策划", icon: GitBranch },
            { id: "production", label: "剧集制作", icon: Film },
        ]
    },

    {
        title: "配置",
        items: [
            { id: "settings", label: "系列设置", icon: Settings },
        ]
    }
];

export function SeriesSidebar({
    currentView,
    onViewChange,
    isCollapsed,
    onToggleCollapse,
    workflowStepStates,
    onBlockedStepClick,
}: SeriesSidebarProps) {
    const renderWorkflowStatus = (view: SeriesView) => {
        if (!["source", "blueprint", "planning", "production"].includes(view)) return null;
        const state = workflowStepStates?.[view as WorkflowStepView];
        if (!state) return null;
        const colorClass =
            state.status === "completed" ? "bg-emerald-500" :
                state.status === "in_progress" ? "bg-blue-500" :
                    state.status === "needs_attention" ? "bg-amber-500" :
                        state.status === "error" ? "bg-red-500" :
                            "bg-slate-400";
        return <span className={cn("h-2 w-2 rounded-full", colorClass)} />;
    };

    return (
        <aside
            className={cn(
                "h-full border-r bg-muted/10 flex flex-col transition-all duration-300 relative group/sidebar",
                isCollapsed ? "w-[60px]" : "w-64"
            )}
        >
            {/* Collapse Toggle */}
            <button
                onClick={onToggleCollapse}
                className="absolute -right-3 top-6 z-10 h-6 w-6 rounded-full border bg-background shadow-sm flex items-center justify-center text-muted-foreground hover:text-foreground opacity-0 group-hover/sidebar:opacity-100 transition-opacity"
            >
                {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
            </button>

            {/* Navigation Groups */}
            <div className="flex-1 overflow-y-auto py-4 px-3 space-y-6 custom-scrollbar">
                {NAV_GROUPS.map((group, groupIndex) => (
                    <div key={group.title}>
                        {!isCollapsed && group.title !== "概览" && (
                            <h4 className="px-2 mb-2 text-xs font-semibold text-muted-foreground/70 uppercase tracking-wider">
                                {group.title}
                            </h4>
                        )}
                        <div className="space-y-1">
                            {group.items.map((item) => {
                                const Icon = item.icon;
                                const isActive = currentView === item.id;

                                return (
                                    <button
                                        key={item.id}
                                        onClick={() => {
                                            const stepState = workflowStepStates?.[item.id as WorkflowStepView];
                                            if (stepState?.blockedReason && onBlockedStepClick) {
                                                onBlockedStepClick(item.id as WorkflowStepView, stepState.blockedReason);
                                                return;
                                            }
                                            onViewChange(item.id);
                                        }}
                                        title={isCollapsed ? item.label : undefined}
                                        className={cn(
                                            "w-full flex items-center gap-3 px-2 py-2 rounded-md text-sm font-medium transition-colors",
                                            isCollapsed && "justify-center px-0",
                                            isActive
                                                ? "bg-primary/10 text-primary"
                                                : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                        )}
                                    >
                                        <Icon className={cn("h-4 w-4 shrink-0", isActive ? "text-primary" : "text-muted-foreground")} />
                                        {!isCollapsed && (
                                            <span className="truncate flex items-center gap-2">
                                                <span>{item.label}</span>
                                                {renderWorkflowStatus(item.id)}
                                            </span>
                                        )}
                                        {isCollapsed && renderWorkflowStatus(item.id)}
                                    </button>
                                );
                            })}
                        </div>
                        {!isCollapsed && groupIndex < NAV_GROUPS.length - 1 && (
                            <div className="mt-4 mx-2 border-b border-border/40" />
                        )}
                    </div>
                ))}
            </div>

            {/* Bottom Actions (Optional) */}
            {!isCollapsed && (
                <div className="p-4 border-t bg-muted/5">
                    <div className="text-xs text-muted-foreground text-center">
                        v0.2.0 Beta
                    </div>
                </div>
            )}
        </aside>
    );
}
