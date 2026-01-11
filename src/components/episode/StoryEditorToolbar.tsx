"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, CompactSelect } from "@/components/ui";
import {
    FileText, Pencil, Eye, Maximize2, Minimize2,
    Sparkles, Wand2, Loader2, Import
} from "lucide-react";
import { cn } from "@/lib/utils";

import type { ScriptDetailLevel } from "@/types/script";
import { QuickSeriesModelSelector } from "@/components/series/planning/QuickSeriesModelSelector";

interface StoryEditorToolbarProps {
    episodeId: string;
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
    viewMode: "text" | "board" | "split" | "enhanced";
    setViewMode: (mode: "text" | "board" | "split" | "enhanced") => void;
}

const DETAIL_LEVEL_OPTIONS = [
    { value: "low", label: "低 - 概述", description: "3-4 个 beat，主线节奏" },
    { value: "medium", label: "中 - 推荐", description: "5-6 个 beat，平衡动作与对话" },
    { value: "high", label: "高 - 动作/情绪", description: "7+ 个 beat，带镜头/构图提示" },
];

export function StoryEditorToolbar({
    episodeId,
    seriesId,
    storyEditor,
    hasParsed,
    characterCount,
    sceneCount,
    viewMode,
    setViewMode,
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
        <div className="h-12 border-b flex items-center justify-between px-4 bg-background/80 backdrop-blur z-20">
            {/* Left Section: Info & Navigation */}
            <div className="flex items-center gap-3">
                {/* Title */}
                <span className="font-semibold text-sm flex items-center text-foreground hidden md:flex">
                    <FileText className="h-4 w-4 mr-2 text-muted-foreground" />
                    剧本正文
                </span>

                {seriesId && (
                    <>
                        <div className="h-4 w-[1px] bg-border/50 hidden md:block" />
                        <QuickSeriesModelSelector seriesId={seriesId} />
                    </>
                )}

                <div className="h-4 w-[1px] bg-border/50" />

                {/* View Mode Toggle - Compact Pill Style */}
                <div className="flex items-center bg-muted/40 rounded-lg p-0.5">
                    <button
                        onClick={() => setViewMode("text")}
                        className={cn(
                            "px-3 py-1.5 rounded-md text-xs font-medium transition-all",
                            viewMode === "text"
                                ? "bg-background shadow-sm text-foreground"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                        title="纯文本视图"
                    >
                        正文
                    </button>
                    <button
                        onClick={() => setViewMode("split")}
                        className={cn(
                            "px-3 py-1.5 rounded-md text-xs font-medium transition-all",
                            viewMode === "split"
                                ? "bg-background shadow-sm text-foreground"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                        title="分屏对照视图"
                    >
                        分屏
                    </button>
                    <button
                        onClick={() => setViewMode("board")}
                        className={cn(
                            "px-3 py-1.5 rounded-md text-xs font-medium transition-all",
                            viewMode === "board"
                                ? "bg-background shadow-sm text-foreground"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                        title="节拍板视图"
                    >
                        节拍
                    </button>
                    <button
                        onClick={() => setViewMode("enhanced")}
                        className={cn(
                            "px-3 py-1.5 rounded-md text-xs font-medium transition-all",
                            viewMode === "enhanced"
                                ? "bg-background shadow-sm text-foreground"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                        title="增强三栏视图"
                    >
                        增强
                    </button>
                </div>

                {/* Status Indicator - Icon only with tooltip */}
                {(isSaving || showSavedHint || isDirty) && (
                    <div
                        className="flex items-center"
                        title={isSaving ? "保存中..." : showSavedHint ? "已保存" : "有未保存的更改"}
                    >
                        {isSaving ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                        ) : showSavedHint ? (
                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        ) : (
                            <span className="h-2 w-2 rounded-full bg-amber-500" />
                        )}
                    </div>
                )}
            </div>

            {/* Right Section: Actions */}
            <div className="flex items-center gap-1">
                {/* Edit/Preview Toggle - Compact */}
                <div className="flex items-center bg-muted/40 rounded-lg p-0.5 mr-1">
                    <button
                        onClick={() => setIsPreviewMode(false)}
                        className={cn(
                            "flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-all",
                            !isPreviewMode
                                ? "bg-background shadow-sm text-foreground"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                        title="编辑模式"
                    >
                        <Pencil className="h-3 w-3" />
                        <span className="hidden sm:inline">编辑</span>
                    </button>
                    <button
                        onClick={() => setIsPreviewMode(true)}
                        disabled={!storyText.trim()}
                        className={cn(
                            "flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-all",
                            isPreviewMode
                                ? "bg-background shadow-sm text-foreground"
                                : "text-muted-foreground hover:text-foreground",
                            !storyText.trim() && "opacity-40 cursor-not-allowed"
                        )}
                        title="预览模式"
                    >
                        <Eye className="h-3 w-3" />
                        <span className="hidden sm:inline">预览</span>
                    </button>
                </div>

                {/* Fullscreen */}
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => (toggleFullscreen || setIsFullscreen)(!isFullscreen)}
                    title={isFullscreen ? "退出全屏" : "全屏编辑"}
                >
                    {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </Button>

                <div className="h-4 w-[1px] bg-border/40 mx-1" />

                {/* AI Assistant */}
                <Button
                    variant={isSmartAssistantOpen ? "secondary" : "ghost"}
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => (toggleSmartAssistant || setIsSmartAssistantOpen)(!isSmartAssistantOpen)}
                >
                    <Sparkles className={cn("h-3.5 w-3.5", isSmartAssistantOpen ? "text-purple-500" : "")} />
                    <span className="ml-1.5 hidden sm:inline">{isSmartAssistantOpen ? "关闭" : "AI"}</span>
                </Button>

                {/* Detail Level - Compact */}
                <div className="w-32 hidden md:block">
                    <CompactSelect
                        label=""
                        value={detailLevel}
                        options={DETAIL_LEVEL_OPTIONS}
                        onChange={(value) => setDetailLevel(value as ScriptDetailLevel)}
                    />
                </div>

                <div className="h-4 w-[1px] bg-border/40 mx-1" />

                {/* Wizard Entry Button */}
                <Link href={`/episodes/${episodeId}/wizard`}>
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        title="使用导入向导分步解析故事"
                    >
                        <Import className="h-3.5 w-3.5" />
                        <span className="ml-1.5 hidden sm:inline">向导</span>
                    </Button>
                </Link>

                {/* Parse Button - Primary Action */}
                <Button
                    onClick={handleParse}
                    disabled={isParsing || storyText.length < 10}
                    size="sm"
                    className="h-7 text-xs bg-primary hover:bg-primary/90"
                >
                    {isParsing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                        <Wand2 className="h-3.5 w-3.5" />
                    )}
                    <span className="ml-1.5">
                        {isParsing ? "解析中" : (hasParsed ? "重新解析" : "拆解场景")}
                    </span>
                </Button>
            </div>
        </div>
    );
}
