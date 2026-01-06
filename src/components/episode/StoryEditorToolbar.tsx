"use client";

import { Button } from "@/components/ui";
import {
    FileText, Pencil, Eye, Maximize2, Minimize2,
    Sparkles, Wand2, Loader2
} from "lucide-react";
import { cn } from "@/lib/utils";

interface StoryEditorToolbarProps {
    storyEditor: {
        isPreviewMode: boolean;
        setIsPreviewMode: (mode: boolean) => void;
        isFullscreen: boolean;
        setIsFullscreen: (fullscreen: boolean) => void;
        isSmartAssistantOpen: boolean;
        setIsSmartAssistantOpen: (open: boolean) => void;
        isParsing: boolean;
        handleParse: () => void;
        storyText: string;
    };
    hasParsed: boolean;
}

export function StoryEditorToolbar({
    storyEditor,
    hasParsed,
}: StoryEditorToolbarProps) {
    const {
        isPreviewMode,
        setIsPreviewMode,
        isFullscreen,
        setIsFullscreen,
        isSmartAssistantOpen,
        setIsSmartAssistantOpen,
        isParsing,
        handleParse,
        storyText,
    } = storyEditor;
    return (
        <div className="h-11 border-b flex items-center justify-between px-4 bg-background/80 backdrop-blur z-20">
            <div className="flex items-center gap-3">
                <span className="font-semibold text-sm flex items-center text-muted-foreground">
                    <FileText className="h-4 w-4 mr-2" />
                    文本编辑器
                </span>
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
                    onClick={() => setIsFullscreen(!isFullscreen)}
                    title={isFullscreen ? "退出全屏" : "全屏编辑"}
                >
                    {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </Button>

                <div className="h-4 w-[1px] bg-border mx-1" />

                <Button
                    variant="outline"
                    size="sm"
                    className="h-8 shadow-sm"
                    onClick={() => setIsSmartAssistantOpen(!isSmartAssistantOpen)}
                >
                    <Sparkles className="mr-1.5 h-3.5 w-3.5 text-purple-500" />
                    {isSmartAssistantOpen ? "关闭助手" : "AI 助手"}
                </Button>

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
