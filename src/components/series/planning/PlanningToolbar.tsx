"use client";

import { Save, Wand2, Eye, EyeOff, Loader2, LayoutGrid, BookOpen } from "lucide-react";
import { Button } from "@/components/ui";

export type PlanningViewMode = "board" | "novel";

interface PlanningToolbarProps {
    onSave: () => void;
    isSaving: boolean;
    onAutoSplit: () => void;
    onAddBrief: () => void;
    isOutlineVisible: boolean;
    onToggleOutline: () => void;
    viewMode: PlanningViewMode;
    onViewModeChange: (mode: PlanningViewMode) => void;
}

export function PlanningToolbar({
    onSave,
    isSaving,
    onAutoSplit,
    onAddBrief,
    isOutlineVisible,
    onToggleOutline,
    viewMode,
    onViewModeChange,
}: PlanningToolbarProps) {
    return (
        <div className="sticky top-0 z-10 w-full h-14 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 flex items-center justify-between px-4">
            {/* Left: Outline Toggle */}
            <div className="flex items-center gap-3">
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={onToggleOutline}
                    title={isOutlineVisible ? "隐藏大纲" : "显示大纲"}
                    className="flex text-muted-foreground"
                >
                    {isOutlineVisible ? (
                        <>
                            <EyeOff className="h-4 w-4 mr-2" />
                            <span className="hidden lg:inline">隐藏大纲</span>
                        </>
                    ) : (
                        <>
                            <Eye className="h-4 w-4 mr-2" />
                            <span className="hidden lg:inline">显示大纲</span>
                        </>
                    )}
                </Button>
            </div>

            {/* Center: View Switcher */}
            <div className="flex bg-muted/50 p-1 rounded-lg">
                <button
                    onClick={() => onViewModeChange("board")}
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${viewMode === "board"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                        }`}
                >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    看板
                </button>
                <button
                    onClick={() => onViewModeChange("novel")}
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${viewMode === "novel"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                        }`}
                >
                    <BookOpen className="h-3.5 w-3.5" />
                    小说
                </button>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={onAutoSplit}
                    className="hidden md:flex bg-purple-500/5 text-purple-600 border-purple-200 hover:bg-purple-500/10"
                    title={viewMode === "board" ? "根据左侧【全剧大纲】进行智能分集" : "根据【原著小说】内容规划篇章"}
                >
                    {viewMode === "board" ? (
                        <>
                            <Wand2 className="h-3.5 w-3.5 mr-2" />
                            AI 智能分集
                        </>
                    ) : (
                        <>
                            <Wand2 className="h-3.5 w-3.5 mr-2" />
                            AI 规划篇章
                        </>
                    )}
                </Button>

                <div className="h-4 w-px bg-border mx-2 hidden md:block" />

                <Button
                    size="sm"
                    onClick={onSave}
                    disabled={isSaving}
                    className="min-w-[100px]"
                >
                    {isSaving ? (
                        <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            保存
                        </>
                    ) : (
                        <>
                            <Save className="h-4 w-4 mr-2" />
                            保存
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}
