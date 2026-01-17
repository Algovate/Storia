"use client";

import { Button, Textarea, Tabs, TabsContent, TabsList, TabsTrigger, Label } from "@/components/ui";
import { Sparkles, Wand2, Loader2, X } from "lucide-react";
import { STORY_GENRES, STORY_LENGTHS } from "@/lib/story/templates";
import { cn } from "@/lib/infra/utils";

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
    if (!isOpen) return null;

    return (
        <div className="absolute right-6 top-32 z-30 w-80 bg-card/95 backdrop-blur-md border rounded-xl shadow-2xl p-4 flex flex-col gap-4 animate-in slide-in-from-right-5 fade-in duration-300 ring-1 ring-black/5">
            <div className="flex items-center justify-between pb-2 border-b border-border/50">
                <h3 className="font-semibold text-sm flex items-center gap-2 text-foreground">
                    <Sparkles className="h-4 w-4 text-purple-500" />
                    创作助手
                </h3>
                <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full hover:bg-muted" onClick={onClose}>
                    <X className="h-3 w-3" />
                </Button>
            </div>

            <Tabs defaultValue="create" className="w-full">
                <TabsList className="grid w-full grid-cols-2 h-8 bg-muted/50 p-0.5">
                    <TabsTrigger value="create" className="text-xs rounded-sm data-[state=active]:bg-background data-[state=active]:shadow-sm">灵感生成</TabsTrigger>
                    <TabsTrigger value="improve" className="text-xs rounded-sm data-[state=active]:bg-background data-[state=active]:shadow-sm">润色优化</TabsTrigger>
                </TabsList>

                <TabsContent value="create" className="space-y-3 mt-3">
                    {/* Genre Selector */}
                    <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">故事类型</Label>
                        <div className="grid grid-cols-3 gap-1.5">
                            {STORY_GENRES.map((genre) => (
                                <button
                                    key={genre.id}
                                    type="button"
                                    onClick={() => onGenreChange(selectedGenre === genre.id ? null : genre.id)}
                                    className={cn(
                                        "flex flex-col items-center gap-0.5 p-2 rounded-lg text-center transition-all",
                                        selectedGenre === genre.id
                                            ? "bg-purple-500/20 border border-purple-500/50 text-purple-700 dark:text-purple-300"
                                            : "bg-muted/50 hover:bg-muted border border-transparent"
                                    )}
                                >
                                    <span className="text-base">{genre.emoji}</span>
                                    <span className="text-[10px] font-medium">{genre.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Length Selector */}
                    <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">视频长度</Label>
                        <div className="flex gap-1.5">
                            {STORY_LENGTHS.map((len) => (
                                <button
                                    key={len.id}
                                    type="button"
                                    onClick={() => onLengthChange(len.id)}
                                    className={cn(
                                        "flex-1 px-2 py-1.5 rounded-md text-xs font-medium transition-all",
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
                        <Label className="text-xs text-muted-foreground">你的想法</Label>
                        <Textarea
                            placeholder={selectedGenre
                                ? `描述你的${STORY_GENRES.find(g => g.id === selectedGenre)?.label || ""}故事...`
                                : "例：赛博朋克风格的侦探故事，雨夜，霓虹灯..."}
                            className="h-20 text-sm resize-none bg-background/50 focus:bg-background transition-colors"
                            value={prompt}
                            onChange={(e) => onPromptChange(e.target.value)}
                        />
                    </div>

                    <Button
                        className="w-full bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-500/20"
                        size="sm"
                        disabled={isGenerating || !prompt.trim()}
                        onClick={() => onGenerate("create")}
                    >
                        {isGenerating ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Wand2 className="mr-2 h-3 w-3" />}
                        {isGenerating ? "生成中..." : "生成故事大纲"}
                    </Button>
                </TabsContent>

                <TabsContent value="improve" className="space-y-3 mt-3">
                    <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">优化选项</Label>
                        <div className="grid grid-cols-2 gap-2">
                            <Button variant="outline" size="sm" className="justify-start h-7 text-xs px-2 bg-background/50" onClick={() => onPromptChange("润色文笔，使其更优美")}>✨ 润色文笔</Button>
                            <Button variant="outline" size="sm" className="justify-start h-7 text-xs px-2 bg-background/50" onClick={() => onPromptChange("扩写细节，增加画面感")}>🔥 扩写细节</Button>
                            <Button variant="outline" size="sm" className="justify-start h-7 text-xs px-2 bg-background/50" onClick={() => onPromptChange("强化冲突和戏剧性")}>🎭 增加张力</Button>
                            <Button variant="outline" size="sm" className="justify-start h-7 text-xs px-2 bg-background/50" onClick={() => onPromptChange("优化对白，使其更自然")}>💬 优化对白</Button>
                        </div>
                        <Textarea
                            placeholder="自定义指令..."
                            className="h-16 text-sm resize-none mt-2 bg-background/50 focus:bg-background transition-colors"
                            value={prompt}
                            onChange={(e) => onPromptChange(e.target.value)}
                        />
                    </div>
                    <Button
                        className="w-full bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-500/20"
                        size="sm"
                        disabled={isGenerating || !hasStoryText || !prompt.trim()}
                        onClick={() => onGenerate("improve")}
                    >
                        {isGenerating ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Sparkles className="mr-2 h-3 w-3" />}
                        {isGenerating ? "优化中..." : "执行优化"}
                    </Button>
                </TabsContent>
            </Tabs>
        </div>
    );
}
