"use client";

import { Save, Wand2, Plus, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";

interface PlanningToolbarProps {
    onSave: () => void;
    isSaving: boolean;
    onAutoSplit: () => void;
    onAddBrief: () => void;
    isOutlineVisible: boolean;
    onToggleOutline: () => void;
}

export function PlanningToolbar({
    onSave,
    isSaving,
    onAutoSplit,
    onAddBrief,
    isOutlineVisible,
    onToggleOutline,
}: PlanningToolbarProps) {
    return (
        <div className="sticky top-0 z-10 w-full h-14 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 flex items-center justify-between px-4">
            {/* Left: Title & Outline Toggle */}
            <div className="flex items-center gap-3">
                <h2 className="text-sm font-medium hidden md:block">剧本编排</h2>
                <div className="hidden lg:block h-4 w-px bg-border" />
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={onToggleOutline}
                    title={isOutlineVisible ? "隐藏大纲" : "显示大纲"}
                    className="hidden lg:flex"
                >
                    {isOutlineVisible ? (
                        <>
                            <EyeOff className="h-4 w-4 mr-2" />
                            隐藏大纲
                        </>
                    ) : (
                        <>
                            <Eye className="h-4 w-4 mr-2" />
                            显示大纲
                        </>
                    )}
                </Button>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={onAutoSplit}
                    className="hidden md:flex"
                >
                    <Wand2 className="h-4 w-4 mr-2 text-purple-500" />
                    AI 智能分集
                </Button>
                <Button
                    size="sm"
                    variant="secondary"
                    onClick={onAddBrief}
                    className="hidden md:flex"
                >
                    <Plus className="h-4 w-4 mr-2" />
                    手动添加
                </Button>

                <div className="h-6 w-px bg-border mx-2 hidden md:block" />

                <Button
                    size="sm"
                    onClick={onSave}
                    disabled={isSaving}
                    variant="ghost"
                    className="text-primary hover:text-primary hover:bg-primary/10"
                >
                    {isSaving ? (
                        <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            保存中...
                        </>
                    ) : (
                        <>
                            <Save className="h-4 w-4 mr-2" />
                            保存大纲
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}
