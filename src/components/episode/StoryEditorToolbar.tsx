"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, ChipSelector } from "@/components/ui";
import {
    FileText, Maximize2, Minimize2,
    Sparkles, Wand2, Loader2, Import,
    Pencil, Eye, ScrollText, LayoutGrid
} from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { FullScriptDialog } from "./FullScriptDialog";

import type { ScriptDetailLevel } from "@/types/script";


interface StoryEditorToolbarProps {
    episodeId: string;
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
        parseProgress: number;
        parseStep: string;
        handleParse: () => void;
        storyText: string;
        wordCount: number;
        paragraphCount: number;
        handleSave: (manual?: boolean) => Promise<void>;
        isSaving: boolean;
        isDirty: boolean;
        detailLevel: ScriptDetailLevel;
        setDetailLevel: (level: ScriptDetailLevel) => void;
        videoMode?: "dialogue" | "narrative";
        setVideoMode?: (mode: "dialogue" | "narrative") => void;
    };
    hasParsed: boolean;
    characterCount: number;
    sceneCount: number;
    viewMode: "text" | "enhanced";
    setViewMode: (mode: "text" | "enhanced") => void;
    onOpenResourceLibrary?: () => void;
}

const DETAIL_LEVEL_OPTIONS = [
    { value: "low", label: "低 - 概述", description: "快速解析，关注核心场景" },
    { value: "medium", label: "中 - 推荐", description: "平衡场景细节与对话" },
    { value: "high", label: "高 - 动作/情绪", description: "详细解析，包含镜头和情绪提示" },
];

const VIDEO_MODE_OPTIONS = [
    { value: "narrative", label: "解说模式", description: "连续旁白推进，画面配合解说（适合知识/解说类短视频）" },
    { value: "dialogue", label: "剧情模式", description: "无气泡，纯对话表演（适合剧情/短剧类短视频）" },
];

const MIN_STORY_TEXT_LENGTH = 10;

export function StoryEditorToolbar({
    episodeId,
    storyEditor,
    hasParsed,
    characterCount,
    sceneCount,
    viewMode,
    setViewMode,
    onOpenResourceLibrary,
}: StoryEditorToolbarProps) {
    const {
        isFullscreen,
        toggleFullscreen,
        setIsFullscreen,
        isSmartAssistantOpen,
        toggleSmartAssistant,
        setIsSmartAssistantOpen,
        isParsing,
        parseProgress,
        parseStep,
        handleParse,
        storyText,
        wordCount,
        isSaving,
        isDirty,
        detailLevel,
        setDetailLevel,
        videoMode = "narrative",
        setVideoMode,
    } = storyEditor;

    const [showSavedHint, setShowSavedHint] = useState(false);
    const [isFullScriptDialogOpen, setIsFullScriptDialogOpen] = useState(false);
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
        <div className="border-b bg-background/80 backdrop-blur z-20">
            <div className="h-12 flex items-center justify-between px-4">
                {/* Left Section: Title & Stats */}
                <div className="flex items-center gap-4">
                    {/* Title */}
                    <span className="font-semibold text-sm flex items-center text-foreground">
                        <FileText className="h-4 w-4 mr-2 text-muted-foreground" />
                        剧本正文
                    </span>

                    {/* Stats - Compact chip style */}
                    <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-muted/50 text-xs text-muted-foreground">
                            <span>{wordCount.toLocaleString()}</span>
                            <span className="text-muted-foreground/50">字</span>
                        </div>

                        {hasParsed && sceneCount > 0 && (
                            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-muted/50 text-xs text-muted-foreground">
                                <span>{sceneCount}</span>
                                <span className="text-muted-foreground/50">场</span>
                            </div>
                        )}

                        {/* Video Mode Badge */}
                        <div className={cn(
                            "flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium",
                            videoMode === "narrative"
                                ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                                : "bg-purple-500/10 text-purple-600 dark:text-purple-400"
                        )}>
                            <span>{videoMode === "narrative" ? "解说" : "剧情"}</span>
                        </div>

                        {/* Save Status */}
                        {(isSaving || showSavedHint || isDirty) && (
                            <div
                                className="flex items-center gap-1.5 px-2 py-1 rounded-full text-xs"
                                title={isSaving ? "保存中..." : showSavedHint ? "已保存" : "有未保存的更改"}
                            >
                                {isSaving ? (
                                    <>
                                        <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                                        <span className="text-muted-foreground">保存中</span>
                                    </>
                                ) : showSavedHint ? (
                                    <>
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                        <span className="text-emerald-600 dark:text-emerald-400">已保存</span>
                                    </>
                                ) : (
                                    <>
                                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                        <span className="text-amber-600 dark:text-amber-400">未保存</span>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Center Section: Primary Action */}
                <div className="flex items-center gap-2">
                    {/* Video Mode Selector */}
                    {setVideoMode && (
                        <ChipSelector
                            label=""
                            options={VIDEO_MODE_OPTIONS}
                            value={videoMode}
                            onChange={(value) => setVideoMode(value as "dialogue" | "narrative")}
                        />
                    )}

                    {/* Detail Level */}
                    <ChipSelector
                        label=""
                        options={DETAIL_LEVEL_OPTIONS}
                        value={detailLevel}
                        onChange={(value) => setDetailLevel((value ?? "medium") as ScriptDetailLevel)}
                    />

                    {/* Go to Storyboard Action - Only valid if scenes exist */}
                    {hasParsed && sceneCount > 0 && (
                        <Link href={`/episodes/${episodeId}/panels`}>
                            <Button
                                size="sm"
                                className="h-8 text-xs bg-emerald-600 hover:bg-emerald-500 text-white px-3 shadow-sm mr-2"
                            >
                                <LayoutGrid className="h-3.5 w-3.5 mr-1.5" />
                                前往分镜制作
                            </Button>
                        </Link>
                    )}

                    {/* Parse Button - Primary Action */}
                    <Button
                        onClick={handleParse}
                        disabled={isParsing || storyText.length < MIN_STORY_TEXT_LENGTH}
                        size="sm"
                        variant={hasParsed ? "outline" : "default"}
                        className={cn(
                            "h-8 text-xs px-4",
                            !hasParsed && "bg-primary hover:bg-primary/90",
                            hasParsed && "hover:bg-muted"
                        )}
                    >
                        {isParsing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                            <Wand2 className="h-3.5 w-3.5" />
                        )}
                        <span className="ml-1.5">
                            {isParsing ? "解析中..." : (hasParsed ? "重新拆解" : "拆解生成分镜")}
                        </span>
                    </Button>
                </div>

                {/* Right Section: Secondary Actions */}
                <div className="flex items-center gap-1">
                    {/* View Mode Toggle */}
                    <div className="flex items-center p-1 rounded-lg mr-2">
                        <Button
                            variant={viewMode === "enhanced" ? "secondary" : "ghost"}
                            size="sm"
                            className={cn(
                                "h-7 px-3 text-xs",
                                viewMode === "enhanced" ? "bg-muted text-foreground font-medium" : "text-muted-foreground"
                            )}
                            onClick={() => setViewMode("enhanced")}
                            title="编辑模式"
                        >
                            <Pencil className="h-3.5 w-3.5 mr-1.5" />
                            编辑
                        </Button>
                        <Button
                            variant={viewMode === "text" ? "secondary" : "ghost"}
                            size="sm"
                            className={cn(
                                "h-7 px-3 text-xs",
                                viewMode === "text" ? "bg-muted text-foreground font-medium" : "text-muted-foreground"
                            )}
                            onClick={() => setViewMode("text")}
                            title="故事概要预览"
                        >
                            <Eye className="h-3.5 w-3.5 mr-1.5" />
                            概要
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            className={cn(
                                "h-7 px-3 text-xs text-muted-foreground"
                            )}
                            onClick={() => setIsFullScriptDialogOpen(true)}
                            title="查看完整剧本（从分镜生成）"
                        >
                            <ScrollText className="h-3.5 w-3.5 mr-1.5" />
                            完整剧本
                        </Button>
                    </div>

                    <div className="h-4 w-[1px] bg-border/40 mx-1" />

                    {/* AI Assistant */}
                    <Button
                        variant={isSmartAssistantOpen ? "secondary" : "ghost"}
                        size="sm"
                        className={cn(
                            "h-8 text-xs gap-1.5",
                            isSmartAssistantOpen && "bg-purple-500/10 text-purple-600 dark:text-purple-400 hover:bg-purple-500/20"
                        )}
                        onClick={() => (toggleSmartAssistant || setIsSmartAssistantOpen)(!isSmartAssistantOpen)}
                    >
                        <Sparkles className={cn("h-3.5 w-3.5", isSmartAssistantOpen && "text-purple-500")} />
                        <span>创作灵感</span>
                    </Button>

                    <div className="h-4 w-[1px] bg-border/40 mx-1" />

                    {/* Wizard Entry */}
                    <Link href={`/episodes/${episodeId}/wizard`}>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs gap-1.5"
                            title="使用导入向导分步解析故事"
                        >
                            <Import className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">向导</span>
                        </Button>
                    </Link>

                    {/* Fullscreen */}
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => (toggleFullscreen || setIsFullscreen)(!isFullscreen)}
                        title={isFullscreen ? "退出全屏" : "全屏编辑"}
                    >
                        {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                    </Button>
                </div>
            </div>

            {/* Parse progress bar when parsing */}
            {isParsing && (
                <div className="px-4 pb-2 flex items-center gap-3">
                    <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden" role="progressbar" aria-valuenow={parseProgress} aria-valuemin={0} aria-valuemax={100}>
                        <div
                            className="h-full bg-primary transition-[width] duration-300 ease-out"
                            style={{ width: `${parseProgress}%` }}
                        />
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
                        {parseStep || "解析中…"}
                        {parseProgress > 0 && parseProgress < 100 ? ` · ${parseProgress}%` : ""}
                    </span>
                </div>
            )}

            {/* Full Script Dialog */}
            <FullScriptDialog
                open={isFullScriptDialogOpen}
                onOpenChange={setIsFullScriptDialogOpen}
                episodeId={episodeId}
            />
        </div>
    );
}
