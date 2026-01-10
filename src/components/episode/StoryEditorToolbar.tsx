"use client";

import { useEffect, useRef, useState } from "react";
import { Button, CompactSelect } from "@/components/ui";
import {
    FileText, Pencil, Eye, Maximize2, Minimize2,
    Sparkles, Wand2, Loader2
} from "lucide-react";
import { cn } from "@/lib/utils";

import type { ScriptDetailLevel } from "@/types/script";
import { QuickSeriesModelSelector } from "@/components/series/planning/QuickSeriesModelSelector";

interface StoryEditorToolbarProps {
    seriesId?: string | null;
    storyEditor: {
        isPreviewMode: boolean;
        setIsPreviewMode: (mode: boolean) => void;
        isFullscreen: boolean;
        setIsFullscreen: (fullscreen: boolean) => void;
        toggleFullscreen: (fullscreen: boolean) => void;
        isSmartAssistantOpen: boolean;
        setIsSmartAssistantOpen: (open: boolean) => void;
        toggleSmartAssistant: (open: boolean) => void;
        isParsing: boolean;
        handleParse: () => void;
        storyText: string;
        wordCount: number;
        paragraphCount: number;
        handleSave: (manual?: boolean) => Promise<void>;
        isSaving: boolean;
        isDirty: boolean;
        detailLevel: ScriptDetailLevel;
        setDetailLevel: (level: ScriptDetailLevel) => void;
    };
    hasParsed: boolean;
    characterCount: number;
    sceneCount: number;
}

const DETAIL_LEVEL_OPTIONS = [
    { value: "low", label: "低 - 概述", description: "3-4 个 beat，主线节奏" },
    { value: "medium", label: "中 - 推荐", description: "5-6 个 beat，平衡动作与对话" },
    { value: "high", label: "高 - 动作/情绪", description: "7+ 个 beat，带镜头/构图提示" },
];

export function StoryEditorToolbar({
    seriesId,
    storyEditor,
    hasParsed,
    characterCount,
    sceneCount,
}: StoryEditorToolbarProps) {
    const {
        isPreviewMode,
        setIsPreviewMode,
        isFullscreen,
        toggleFullscreen,
        setIsFullscreen,
        isSmartAssistantOpen,
        toggleSmartAssistant,
        setIsSmartAssistantOpen,
        isParsing,
        handleParse,
        storyText,
        wordCount,
        paragraphCount,
        isSaving,
        isDirty,
        detailLevel,
        setDetailLevel,
    } = storyEditor;

    const [showSavedHint, setShowSavedHint] = useState(false);
    const wasSavingRef = useRef(false);

    useEffect(() => {
        if (wasSavingRef.current && !isSaving && !isDirty) {
            setShowSavedHint(true);
            const timer = setTimeout(() => setShowSavedHint(false), 2000);
            return () => clearTimeout(timer);
        }
        wasSavingRef.current = isSaving;
    }, [isSaving, isDirty]);

    return (
        <div className="h-11 border-b flex items-center justify-between px-4 bg-background/80 backdrop-blur z-20">
            <div className="flex items-center gap-4">
                <div className="flex items-center gap-3">
                    <span className="font-semibold text-sm flex items-center text-muted-foreground hidden md:flex">
                        <FileText className="h-4 w-4 mr-2" />
                        剧本正文
                    </span>
                    {seriesId && (
                        <>
                            <div className="h-3 w-[1px] bg-border/50 hidden md:block" />
                            <QuickSeriesModelSelector seriesId={seriesId} />
                        </>
                    )}
                </div>

                {/* Save Status - Non-blocking indicator */}
                {(isSaving || isDirty || showSavedHint) && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        {isSaving ? (
                            <>
                                <Loader2 className="h-3 w-3 animate-spin" />
                                保存中...
                            </>
                        ) : showSavedHint ? (
                            <>
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                已保存
                            </>
                        ) : (
                            <>
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                待保存
                            </>
                        )}
                    </div>
                )}

                {/* Stats */}
                <div className="flex items-center gap-3 text-xs text-muted-foreground/80 pl-2 border-l border-border/40">
                    <span title="字数">{wordCount} 字</span>
                    <span className="opacity-30">|</span>
                    <span title="段落">{paragraphCount} 段</span>
                    <span className="opacity-30">|</span>
                    <span title="角色">{characterCount} 角</span>
                    <span className="opacity-30">|</span>
                    <span title="场景">{sceneCount} 场</span>
                </div>
            </div>

            <div className="flex items-center gap-1.5">
                {/* Preview/Edit Toggle */}
                <div className="flex items-center bg-muted/50 rounded-lg p-0.5">
                    <button
                        onClick={() => setIsPreviewMode(false)}
                        className={cn(
                            "flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                            !isPreviewMode
                                ? "bg-background shadow-sm text-foreground"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                    >
                        <Pencil className="h-3 w-3" />
                        编辑
                    </button>
                    <button
                        onClick={() => setIsPreviewMode(true)}
                        disabled={!storyText.trim()}
                        className={cn(
                            "flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                            isPreviewMode
                                ? "bg-background shadow-sm text-foreground"
                                : "text-muted-foreground hover:text-foreground",
                            !storyText.trim() && "opacity-50 cursor-not-allowed"
                        )}
                    >
                        <Eye className="h-3 w-3" />
                        预览
                    </button>
                </div>

                {/* Fullscreen Toggle */}
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => (toggleFullscreen || setIsFullscreen)(!isFullscreen)}
                    title={isFullscreen ? "退出全屏" : "全屏编辑"}
                >
                    {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </Button>

                <div className="h-4 w-[1px] bg-border mx-1" />

                <Button
                    variant="outline"
                    size="sm"
                    className="h-8 shadow-sm"
                    onClick={() => (toggleSmartAssistant || setIsSmartAssistantOpen)(!isSmartAssistantOpen)}
                >
                    <Sparkles className="mr-1.5 h-3.5 w-3.5 text-purple-500" />
                    {isSmartAssistantOpen ? "关闭助手" : "AI 助手"}
                </Button>

                <div className="h-4 w-[1px] bg-border mx-1" />

                <div className="w-40">
                    <CompactSelect
                        label="剧本细节等级"
                        value={detailLevel}
                        options={DETAIL_LEVEL_OPTIONS}
                        onChange={(value) => setDetailLevel(value as ScriptDetailLevel)}
                    />
                </div>

                <div className="h-4 w-[1px] bg-border mx-1" />

                <Button
                    onClick={handleParse}
                    disabled={isParsing || storyText.length < 10}
                    size="sm"
                    variant="secondary"
                    className="h-8 text-xs"
                >
                    <span className="inline-flex items-center">
                        {isParsing ? (
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                            <Wand2 className="mr-1.5 h-3.5 w-3.5" />
                        )}
                    </span>
                    {isParsing ? "解析中" : (hasParsed ? "重新解析" : "自动拆解场景")}
                </Button>
            </div>
        </div>
    );
}
