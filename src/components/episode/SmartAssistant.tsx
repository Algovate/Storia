"use client";

import { Button, Textarea, Tabs, TabsContent, TabsList, TabsTrigger, Label } from "@/components/ui";
import { Sparkles, Wand2, Loader2, X, ChevronUp, ChevronDown } from "lucide-react";
import { STORY_GENRES, STORY_LENGTHS } from "@/lib/story/templates";
import { cn } from "@/lib/infra/utils";
import { useState } from "react";

interface SmartAssistantProps {
    isOpen: boolean;
    onClose: () => void;
    prompt: string;
    onPromptChange: (prompt: string) => void;
    isGenerating: boolean;
    onGenerate: (type: "create" | "improve") => void;
    hasStoryText: boolean;
    selectedGenre: string | null;
    onGenreChange: (genre: string | null) => void;
    selectedLength: string;
    onLengthChange: (length: string) => void;
}

export function SmartAssistant({
    isOpen,
    onClose,
    prompt,
    onPromptChange,
    isGenerating,
    onGenerate,
    hasStoryText,
    selectedGenre,
    onGenreChange,
    selectedLength,
    onLengthChange,
}: SmartAssistantProps) {
    const [isMinimized, setIsMinimized] = useState(false);

    if (!isOpen) return null;

    return (
        <div
            className={cn(
                "absolute left-1/2 -translate-x-1/2 z-30",
                "bg-card/95 backdrop-blur-md border rounded-2xl shadow-2xl",
                "flex flex-col gap-4 animate-in fade-in duration-300",
                "ring-1 ring-black/5 dark:ring-white/5",
                isMinimized
                    ? "bottom-4 w-auto px-4 py-2"
                    : "bottom-6 w-[400px] max-w-[calc(100vw-2rem)] p-5"
            )}
        >
            {/* Header */}
            <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm flex items-center gap-2 text-foreground">
                    <div className="h-6 w-6 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center">
                        <Sparkles className="h-3.5 w-3.5 text-white" />
                    </div>
                    AI 创作助手
                </h3>
                <div className="flex items-center gap-1">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-lg hover:bg-muted"
                        onClick={() => setIsMinimized(!isMinimized)}
                    >
                        {isMinimized ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-lg hover:bg-muted"
                        onClick={onClose}
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            {!isMinimized && (
                <Tabs defaultValue="create" className="w-full">
                    <TabsList className="grid w-full grid-cols-2 h-9 bg-muted/50 p-0.5 rounded-lg">
                        <TabsTrigger
                            value="create"
                            className="text-xs rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm"
                        >
                            灵感生成
                        </TabsTrigger>
                        <TabsTrigger
                            value="improve"
                            className="text-xs rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm"
                        >
                            润色优化
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="create" className="space-y-4 mt-4">
                        {/* Genre Selector */}
                        <div className="space-y-2">
                            <Label className="text-xs text-muted-foreground font-medium">故事类型</Label>
                            <div className="grid grid-cols-4 gap-2">
                                {STORY_GENRES.map((genre) => (
                                    <button
                                        key={genre.id}
                                        type="button"
                                        onClick={() => onGenreChange(selectedGenre === genre.id ? null : genre.id)}
                                        className={cn(
                                            "flex flex-col items-center gap-1 p-2.5 rounded-xl text-center transition-all",
                                            selectedGenre === genre.id
                                                ? "bg-purple-500/15 border-2 border-purple-500/50 text-purple-700 dark:text-purple-300"
                                                : "bg-muted/50 hover:bg-muted border-2 border-transparent"
                                        )}
                                    >
                                        <span className="text-lg">{genre.emoji}</span>
                                        <span className="text-[10px] font-medium leading-tight">{genre.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Length Selector */}
                        <div className="space-y-2">
                            <Label className="text-xs text-muted-foreground font-medium">视频长度</Label>
                            <div className="flex gap-2">
                                {STORY_LENGTHS.map((len) => (
                                    <button
                                        key={len.id}
                                        type="button"
                                        onClick={() => onLengthChange(len.id)}
                                        className={cn(
                                            "flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-all",
                                            selectedLength === len.id
                                                ? "bg-primary text-primary-foreground shadow-sm"
                                                : "bg-muted/50 hover:bg-muted text-foreground"
                                        )}
                                    >
                                        {len.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Prompt Input */}
                        <div className="space-y-2">
                            <Label className="text-xs text-muted-foreground font-medium">你的想法</Label>
                            <Textarea
                                placeholder={selectedGenre
                                    ? `描述你的${STORY_GENRES.find(g => g.id === selectedGenre)?.label || ""}故事...`
                                    : "例：赛博朋克风格的侦探故事，雨夜，霓虹灯..."}
                                className="h-20 text-sm resize-none bg-background/50 focus:bg-background transition-colors rounded-xl"
                                value={prompt}
                                onChange={(e) => onPromptChange(e.target.value)}
                            />
                        </div>

                        <Button
                            className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-lg shadow-purple-500/20"
                            size="default"
                            disabled={isGenerating || !prompt.trim()}
                            onClick={() => onGenerate("create")}
                        >
                            {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                            {isGenerating ? "生成中..." : "生成故事大纲"}
                        </Button>
                    </TabsContent>

                    <TabsContent value="improve" className="space-y-4 mt-4">
                        <div className="space-y-3">
                            <Label className="text-xs text-muted-foreground font-medium">快速优化</Label>
                            <div className="grid grid-cols-2 gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="justify-start h-9 text-xs px-3 bg-background/50 rounded-lg"
                                    onClick={() => onPromptChange("润色文笔，使其更优美")}
                                >
                                    ✨ 润色文笔
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="justify-start h-9 text-xs px-3 bg-background/50 rounded-lg"
                                    onClick={() => onPromptChange("扩写细节，增加画面感")}
                                >
                                    🔥 扩写细节
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="justify-start h-9 text-xs px-3 bg-background/50 rounded-lg"
                                    onClick={() => onPromptChange("强化冲突和戏剧性")}
                                >
                                    🎭 增加张力
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="justify-start h-9 text-xs px-3 bg-background/50 rounded-lg"
                                    onClick={() => onPromptChange("优化对白，使其更自然")}
                                >
                                    💬 优化对白
                                </Button>
                            </div>

                            <div className="pt-2">
                                <Label className="text-xs text-muted-foreground font-medium">自定义指令</Label>
                                <Textarea
                                    placeholder="输入你的优化需求..."
                                    className="h-16 text-sm resize-none mt-2 bg-background/50 focus:bg-background transition-colors rounded-xl"
                                    value={prompt}
                                    onChange={(e) => onPromptChange(e.target.value)}
                                />
                            </div>
                        </div>

                        <Button
                            className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-lg shadow-purple-500/20"
                            size="default"
                            disabled={isGenerating || !hasStoryText || !prompt.trim()}
                            onClick={() => onGenerate("improve")}
                        >
                            {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                            {isGenerating ? "优化中..." : "执行优化"}
                        </Button>
                    </TabsContent>
                </Tabs>
            )}
        </div>
    );
}
