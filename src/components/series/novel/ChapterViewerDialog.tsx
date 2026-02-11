
import React, { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { ParsedChapter, StoryKnowledgeBase } from "@/lib/ai/story/types";
import { cn } from "@/lib/infra/utils";
import {
    ChevronLeft,
    ChevronRight,
    Search,
    Maximize2,
    Minimize2,
    Type,
    AlignLeft,
    FileText,
    BookOpen,
    Sparkles,
    Users,
    MapPin,
    Zap
} from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

type ViewMode = 'content' | 'summary';

interface ChapterViewerDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    chapters: ParsedChapter[];
    initialChapterId?: string;
    storyBible?: StoryKnowledgeBase;
}

export function ChapterViewerDialog({
    open,
    onOpenChange,
    chapters,
    initialChapterId,
    storyBible
}: ChapterViewerDialogProps) {
    const [selectedChapterId, setSelectedChapterId] = useState<string | undefined>(initialChapterId);
    const [searchQuery, setSearchQuery] = useState("");
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [fontSize, setFontSize] = useState(18);
    const scrollAreaRef = useRef<HTMLDivElement>(null);
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [viewMode, setViewMode] = useState<ViewMode>('content');

    // Default to first chapter if none selected
    useEffect(() => {
        if (open && !selectedChapterId && chapters.length > 0) {
            setSelectedChapterId(chapters[0].id);
        }
    }, [open, chapters, selectedChapterId]);

    // Keyboard navigation
    useEffect(() => {
        if (!open) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "ArrowRight") {
                navigateChapter(1);
            } else if (e.key === "ArrowLeft") {
                navigateChapter(-1);
            } else if (e.key === "f" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                document.getElementById("chapter-search")?.focus();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [open, selectedChapterId, chapters]);

    const navigateChapter = (direction: number) => {
        if (!selectedChapterId) return;
        const currentIndex = chapters.findIndex(c => c.id === selectedChapterId);
        if (currentIndex === -1) return;

        const newIndex = currentIndex + direction;
        if (newIndex >= 0 && newIndex < chapters.length) {
            setSelectedChapterId(chapters[newIndex].id);
            // Reset scroll
            const viewport = scrollAreaRef.current?.querySelector('[data-radix-scroll-area-viewport]');
            if (viewport) viewport.scrollTop = 0;
        }
    };

    const activeChapter = chapters.find(c => c.id === selectedChapterId);
    const activeChapterSummary = activeChapter && storyBible?.chapterSummaries?.[activeChapter.id];

    const filteredChapters = chapters.filter(c =>
        c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.id.includes(searchQuery)
    );

    const toggleFullscreen = () => {
        setIsFullscreen(!isFullscreen);
    };

    const hasSummary = !!activeChapterSummary;

    return (
        <Dialog
            open={open}
            onOpenChange={onOpenChange}
            className={cn(
                "transition-all duration-300",
                isFullscreen ? "w-screen h-screen max-w-none rounded-none border-0" : "max-w-[90vw] w-[1200px] h-[85vh]"
            )}
        >
            <DialogContent className="flex flex-col p-0 gap-0 h-full border-0">
                {/* Header Toolbar */}
                <div className="flex items-center justify-between px-4 py-3 border-b bg-background shrink-0 z-10">
                    <div className="flex items-center gap-4">
                        <DialogTitle className="text-base font-medium flex items-center gap-2">
                            <span className="text-muted-foreground font-normal">阅读模式</span>
                            {activeChapter && (
                                <>
                                    <span className="text-muted-foreground">/</span>
                                    <span>{activeChapter.title}</span>
                                </>
                            )}
                        </DialogTitle>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* View Mode Toggle */}
                        <div className="flex items-center bg-muted rounded-md border mr-2">
                            <Button
                                variant="ghost"
                                size="sm"
                                className={cn(
                                    "h-8 px-3 text-xs",
                                    viewMode === 'content' ? "bg-background text-foreground" : "text-muted-foreground"
                                )}
                                onClick={() => setViewMode('content')}
                            >
                                <BookOpen className="w-3.5 h-3.5 mr-1.5" />
                                原文
                            </Button>
                            <div className="w-px h-4 bg-border" />
                            <Button
                                variant="ghost"
                                size="sm"
                                className={cn(
                                    "h-8 px-3 text-xs",
                                    viewMode === 'summary' ? "bg-background text-foreground" : "text-muted-foreground"
                                )}
                                onClick={() => setViewMode('summary')}
                                disabled={!hasSummary}
                                title={!hasSummary ? "该章节暂无总结" : "查看AI总结"}
                            >
                                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                                总结
                            </Button>
                        </div>

                        {/* Chapter Navigation */}
                        <div className="flex items-center bg-muted rounded-md border mr-2">
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 px-2 text-muted-foreground hover:text-foreground"
                                onClick={() => navigateChapter(-1)}
                                disabled={!selectedChapterId || chapters[0].id === selectedChapterId}
                                title="上一章 (←)"
                            >
                                <ChevronLeft className="w-4 h-4" />
                            </Button>
                            <div className="w-px h-4 bg-border" />
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 px-2 text-muted-foreground hover:text-foreground"
                                onClick={() => navigateChapter(1)}
                                disabled={!selectedChapterId || chapters[chapters.length - 1].id === selectedChapterId}
                                title="下一章 (→)"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </Button>
                        </div>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                    <Type className="w-4 h-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuLabel>显示设置</DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <div className="p-2 flex items-center gap-2">
                                    <Button
                                        variant="outline" size="sm" className="h-8 w-8 p-0"
                                        onClick={() => setFontSize(Math.max(12, fontSize - 2))}
                                    >
                                        A-
                                    </Button>
                                    <span className="text-xs w-8 text-center">{fontSize}</span>
                                    <Button
                                        variant="outline" size="sm" className="h-8 w-8 p-0"
                                        onClick={() => setFontSize(Math.min(32, fontSize + 2))}
                                    >
                                        A+
                                    </Button>
                                </div>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            title={sidebarOpen ? "隐藏目录" : "显示目录"}
                        >
                            <AlignLeft className="w-4 h-4" />
                        </Button>

                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={toggleFullscreen}
                            title={isFullscreen ? "退出全屏" : "全屏阅读"}
                        >
                            {isFullscreen ? (
                                <Minimize2 className="w-4 h-4" />
                            ) : (
                                <Maximize2 className="w-4 h-4" />
                            )}
                        </Button>
                    </div>
                </div>

                <div className="flex-1 flex overflow-hidden">
                    {/* Sidebar: Chapter List */}
                    <div className={cn(
                        "border-r flex flex-col bg-muted/10 transition-all duration-300 ease-in-out",
                        sidebarOpen ? "w-72 opacity-100" : "w-0 opacity-0 border-none overflow-hidden"
                    )}>
                        <div className="p-3 border-b">
                            <div className="relative">
                                <Search className="absolute left-2 top-2.5 w-4 h-4 text-muted-foreground" />
                                <Input
                                    id="chapter-search"
                                    placeholder="搜索章节..."
                                    className="pl-8 h-9"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                        </div>
                        <ScrollArea className="flex-1">
                            <div className="flex flex-col py-2">
                                {filteredChapters.length === 0 && (
                                    <div className="p-4 text-center text-sm text-muted-foreground">
                                        未找到匹配章节
                                    </div>
                                )}
                                {filteredChapters.map((chapter) => (
                                    <button
                                        key={chapter.id}
                                        onClick={() => setSelectedChapterId(chapter.id)}
                                        className={cn(
                                            "text-left px-4 py-3 text-sm hover:bg-muted/50 transition-colors border-l-4 border-transparent",
                                            selectedChapterId === chapter.id
                                                ? "bg-muted font-medium border-l-primary text-primary"
                                                : "text-muted-foreground"
                                        )}
                                    >
                                        <div className="truncate mb-0.5">{chapter.title}</div>
                                        <div className="text-[10px] opacity-70">
                                            {chapter.wordCount.toLocaleString()} 字
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </ScrollArea>
                        <div className="p-2 border-t text-xs text-center text-muted-foreground bg-muted/5">
                            共 {chapters.length} 章 · {chapters.reduce((sum, c) => sum + c.wordCount, 0).toLocaleString()} 字
                        </div>
                    </div>

                    {/* Main Content: Chapter Text or Summary */}
                    <div className="flex-1 flex flex-col bg-background relative overflow-hidden">
                        {activeChapter ? (
                            <ScrollArea className="flex-1" ref={scrollAreaRef}>
                                {viewMode === 'content' ? (
                                    /* Original Content View */
                                    <div className="max-w-4xl mx-auto px-12 py-12 min-h-full bg-background shadow-sm my-0">
                                        <div className="mb-10 text-center border-b pb-6">
                                            <div className="text-sm text-muted-foreground mb-2">
                                                第 {chapters.indexOf(activeChapter) + 1} 章
                                            </div>
                                            <h2 className="text-3xl font-bold tracking-tight text-foreground">
                                                {activeChapter.title}
                                            </h2>
                                        </div>

                                        <div
                                            className="whitespace-pre-wrap leading-loose text-foreground/90 font-serif selection:bg-primary/20"
                                            style={{ fontSize: `${fontSize}px` }}
                                        >
                                            {activeChapter.content}
                                        </div>

                                        <div className="mt-16 pt-8 border-t flex justify-between text-muted-foreground text-sm">
                                            <Button
                                                variant="ghost"
                                                onClick={() => navigateChapter(-1)}
                                                disabled={chapters[0].id === selectedChapterId}
                                            >
                                                <ChevronLeft className="w-4 h-4 mr-2" />
                                                上一章
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                onClick={() => navigateChapter(1)}
                                                disabled={chapters[chapters.length - 1].id === selectedChapterId}
                                            >
                                                下一章
                                                <ChevronRight className="w-4 h-4 ml-2" />
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    /* Summary View */
                                    <div className="max-w-4xl mx-auto px-12 py-12 min-h-full bg-background">
                                        <div className="mb-10 text-center border-b pb-6">
                                            <div className="text-sm text-muted-foreground mb-2 flex items-center justify-center gap-2">
                                                <Sparkles className="w-4 h-4" />
                                                第 {chapters.indexOf(activeChapter) + 1} 章 AI 分析
                                            </div>
                                            <h2 className="text-3xl font-bold tracking-tight text-foreground">
                                                {activeChapter.title}
                                            </h2>
                                        </div>

                                        {activeChapterSummary ? (
                                            <div className="space-y-6">
                                                {/* Summary */}
                                                <div>
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <FileText className="w-4 h-4 text-primary" />
                                                        <h3 className="text-sm font-semibold text-foreground">章节摘要</h3>
                                                    </div>
                                                    <div className="bg-muted/30 border rounded-lg p-4">
                                                        <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">
                                                            {activeChapterSummary.summary}
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Key Events */}
                                                {activeChapterSummary.keyEvents?.length > 0 && (
                                                    <div>
                                                        <div className="flex items-center gap-2 mb-3">
                                                            <Zap className="w-4 h-4 text-primary" />
                                                            <h3 className="text-sm font-semibold text-foreground">关键事件</h3>
                                                        </div>
                                                        <div className="space-y-2">
                                                            {activeChapterSummary.keyEvents.map((event, idx) => (
                                                                <div
                                                                    key={idx}
                                                                    className="flex items-start gap-3 bg-muted/30 border rounded-lg p-3"
                                                                >
                                                                    <div className="flex-shrink-0 w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-medium">
                                                                        {idx + 1}
                                                                    </div>
                                                                    <p className="text-sm text-foreground/90 leading-relaxed flex-1">
                                                                        {event}
                                                                    </p>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Characters and Locations */}
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    {/* Characters Present */}
                                                    {activeChapterSummary.charactersPresent?.length > 0 && (
                                                        <div>
                                                            <div className="flex items-center gap-2 mb-3">
                                                                <Users className="w-4 h-4 text-primary" />
                                                                <h3 className="text-sm font-semibold text-foreground">本章角色</h3>
                                                            </div>
                                                            <div className="flex flex-wrap gap-2">
                                                                {activeChapterSummary.charactersPresent.map((char, idx) => (
                                                                    <Badge
                                                                        key={idx}
                                                                        variant="secondary"
                                                                        className="text-xs"
                                                                    >
                                                                        {char}
                                                                    </Badge>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Locations */}
                                                    {activeChapterSummary.locations?.length > 0 && (
                                                        <div>
                                                            <div className="flex items-center gap-2 mb-3">
                                                                <MapPin className="w-4 h-4 text-primary" />
                                                                <h3 className="text-sm font-semibold text-foreground">场景地点</h3>
                                                            </div>
                                                            <div className="flex flex-wrap gap-2">
                                                                {activeChapterSummary.locations.map((loc, idx) => (
                                                                    <Badge
                                                                        key={idx}
                                                                        variant="secondary"
                                                                        className="text-xs"
                                                                    >
                                                                        {loc}
                                                                    </Badge>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Metadata */}
                                                {(activeChapterSummary.timeframe || activeChapterSummary.pacing || activeChapterSummary.mood) && (
                                                    <div className="grid grid-cols-3 gap-3">
                                                        {activeChapterSummary.timeframe && (
                                                            <div className="bg-muted/50 rounded-lg p-3 border">
                                                                <div className="text-xs text-muted-foreground mb-1">时间线</div>
                                                                <div className="text-sm font-medium text-foreground">
                                                                    {activeChapterSummary.timeframe}
                                                                </div>
                                                            </div>
                                                        )}
                                                        {activeChapterSummary.pacing && (
                                                            <div className="bg-muted/50 rounded-lg p-3 border">
                                                                <div className="text-xs text-muted-foreground mb-1">节奏</div>
                                                                <div className="text-sm font-medium text-foreground">
                                                                    {activeChapterSummary.pacing === 'slow' ? '缓慢' :
                                                                        activeChapterSummary.pacing === 'moderate' ? '适中' : '快速'}
                                                                </div>
                                                            </div>
                                                        )}
                                                        {activeChapterSummary.mood && (
                                                            <div className="bg-muted/50 rounded-lg p-3 border">
                                                                <div className="text-xs text-muted-foreground mb-1">情绪</div>
                                                                <div className="text-sm font-medium text-foreground">
                                                                    {activeChapterSummary.mood}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="text-center py-12">
                                                <Sparkles className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                                                <p className="text-muted-foreground">该章节暂未进行深度分析</p>
                                                <p className="text-sm text-muted-foreground mt-2">请先在 Planning 页面执行深度分析</p>
                                            </div>
                                        )}

                                        <div className="mt-16 pt-8 border-t flex justify-between text-muted-foreground text-sm">
                                            <Button
                                                variant="ghost"
                                                onClick={() => navigateChapter(-1)}
                                                disabled={chapters[0].id === selectedChapterId}
                                            >
                                                <ChevronLeft className="w-4 h-4 mr-2" />
                                                上一章
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                onClick={() => navigateChapter(1)}
                                                disabled={chapters[chapters.length - 1].id === selectedChapterId}
                                            >
                                                下一章
                                                <ChevronRight className="w-4 h-4 ml-2" />
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </ScrollArea>
                        ) : (
                            <div className="flex-1 flex items-center justify-center text-muted-foreground">
                                请在左侧选择章节开始阅读
                            </div>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
