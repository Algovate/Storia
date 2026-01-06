"use client";

import { Save, Wand2, PlayCircle, Eye, EyeOff, Plus, FileText, Clapperboard, Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui";

type PlanningView = "planning" | "production";

interface PlanningToolbarProps {
    onSave: () => void;
    isSaving: boolean;
    onAutoSplit: () => void;
    onBatchCreate: () => void;
    canBatchCreate: boolean;
    isCreatingEpisodes: boolean;
    viewMode: "split" | "full";
    onViewModeChange: (mode: "split" | "full") => void;
    onAddBrief: () => void;
    hasSelection: boolean;
    selectionCount: number;
    activeView: PlanningView;
    onViewChange: (view: PlanningView) => void;
}

export function PlanningToolbar({
    onSave,
    isSaving,
    onAutoSplit,
    onBatchCreate,
    canBatchCreate,
    isCreatingEpisodes,
    viewMode,
    onViewModeChange,
    onAddBrief,
    hasSelection,
    selectionCount,
    activeView,
    onViewChange,
}: PlanningToolbarProps) {
    return (
        <div className="sticky top-0 z-10 w-full h-14 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 flex items-center justify-between px-4">
            {/* Left: View Mode Toggle (only show in planning view) */}
            <div className="flex items-center gap-2">
                {activeView === "planning" && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onViewModeChange(viewMode === "split" ? "full" : "split")}
                        title={viewMode === "split" ? "切换全屏视图" : "切换分屏视图"}
                    >
                        {viewMode === "split" ? (
                            <EyeOff className="h-4 w-4 mr-2" />
                        ) : (
                            <Eye className="h-4 w-4 mr-2" />
                        )}
                        {viewMode === "split" ? "专注模式" : "对比模式"}
                    </Button>
                )}
            </div>

            {/* Center: View Tabs */}
            <div className="absolute left-1/2 -translate-x-1/2 flex items-center bg-muted/50 p-1 rounded-lg border border-border/50">
                <Button
                    variant={activeView === "planning" ? "secondary" : "ghost"}
                    size="sm"
                    className={`h-7 px-3 text-xs font-medium ${activeView === "planning"
                            ? "bg-background shadow-sm text-foreground"
                            : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                        }`}
                    onClick={() => onViewChange("planning")}
                >
                    <FileText className="h-3.5 w-3.5 mr-1.5" />
                    大纲规划
                </Button>
                <Button
                    variant={activeView === "production" ? "secondary" : "ghost"}
                    size="sm"
                    className={`h-7 px-3 text-xs font-medium ${activeView === "production"
                            ? "bg-background shadow-sm text-foreground"
                            : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                        }`}
                    onClick={() => onViewChange("production")}
                >
                    <Clapperboard className="h-3.5 w-3.5 mr-1.5" />
                    生产控制台
                </Button>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-2">
                {activeView === "planning" && (
                    <>
                        {hasSelection ? (
                            <Button
                                size="sm"
                                variant="default"
                                onClick={onBatchCreate}
                                disabled={!canBatchCreate || isCreatingEpisodes}
                                className="bg-purple-600 hover:bg-purple-700 text-white"
                            >
                                <PlayCircle className="h-4 w-4 mr-2" />
                                批量生成 ({selectionCount})
                            </Button>
                        ) : (
                            <>
                                <Button variant="outline" size="sm" onClick={onAutoSplit}>
                                    <Wand2 className="h-4 w-4 mr-2 text-purple-500" />
                                    AI 智能分集
                                </Button>
                                <Button size="sm" variant="secondary" onClick={onAddBrief}>
                                    <Plus className="h-4 w-4 mr-2" />
                                    手动添加
                                </Button>
                            </>
                        )}

                        <div className="h-6 w-px bg-border mx-2" />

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
                    </>
                )}
            </div>
        </div>
    );
}
