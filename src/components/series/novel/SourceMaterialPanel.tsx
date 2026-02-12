import { useMemo, useState } from "react";
import { BookOpen, Clock3, Download, FileText, Search, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ParsedChapter } from "@/lib/ai/story/types";
import { ChapterList } from "./ChapterList";
import { NovelUploadZone } from "./NovelUploadZone";
import { StoryBibleCard } from "./StoryBibleCard";
import { ChapterViewerDialog } from "./ChapterViewerDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface SourceMaterialPanelProps {
    seriesId: string;
    chapters: ParsedChapter[];
    isUploading: boolean;
    uploadStatus?: string;
    onFileUpload: (file: File) => Promise<void>;
    storyBible: any;
    isAnalyzing: boolean;
    analysisStatus?: string;
    onAnalyze: () => Promise<void>;
    onViewStoryBible?: () => void;
    onClear?: () => Promise<void>;
    className?: string; // New prop for styling
    hideStoryBible?: boolean; // New prop to control internal StoryBible rendering
}

export function SourceMaterialPanel({
    seriesId,
    chapters,
    isUploading,
    uploadStatus,
    onFileUpload,
    storyBible,
    isAnalyzing,
    analysisStatus,
    onAnalyze,
    onViewStoryBible,
    onClear,
    className,
    hideStoryBible = false
}: SourceMaterialPanelProps) {
    const [showClearDialog, setShowClearDialog] = useState(false);
    const [showChapterViewer, setShowChapterViewer] = useState(false);
    const [selectedChapterId, setSelectedChapterId] = useState<string>();
    const [searchKeyword, setSearchKeyword] = useState("");

    const totalWordCount = useMemo(
        () => chapters.reduce((sum, chapter) => sum + (chapter.wordCount || 0), 0),
        [chapters]
    );
    const estimatedReadingMinutes = useMemo(
        () => Math.max(1, Math.round(totalWordCount / 450)),
        [totalWordCount]
    );
    const filteredChapters = useMemo(() => {
        const keyword = searchKeyword.trim().toLowerCase();
        if (!keyword) return chapters;
        return chapters.filter((chapter) => {
            const searchableText = `${chapter.title} ${chapter.content}`.toLowerCase();
            return searchableText.includes(keyword);
        });
    }, [chapters, searchKeyword]);

    const handleChapterClick = (chapterId: string) => {
        setSelectedChapterId(chapterId);
        setShowChapterViewer(true);
    };

    const handleDownload = () => {
        if (chapters.length === 0) return;

        // Reconstruct the novel text
        const content = chapters.map(c => `第 ${c.id} 章 ${c.title}\n\n${c.content}\n`).join("\n_ _ _\n\n");
        const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = `novel_${seriesId}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleConfirmClear = async () => {
        if (onClear) {
            await onClear();
        }
        setShowClearDialog(false);
    };

    return (
        <div className={`flex h-full flex-col gap-4 ${className || "w-full"}`}>
            <div className="rounded-2xl border bg-gradient-to-r from-primary/5 via-background to-emerald-500/5 p-4 lg:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-2">
                        <div className="flex items-center gap-2">
                            <BookOpen className="h-5 w-5 text-primary" />
                            <h3 className="text-lg font-semibold text-foreground">原著内容工作台</h3>
                        </div>
                        <p className="text-sm leading-6 text-muted-foreground">
                            上传、检索并审阅章节内容，确保后续分集规划和系列圣经分析有完整语料基础。
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className="h-6 px-2 text-xs leading-6">
                                章节 {chapters.length} 章
                            </Badge>
                            <Badge variant="outline" className="h-6 px-2 text-xs leading-6">
                                约 {totalWordCount.toLocaleString("zh-CN")} 字
                            </Badge>
                            <Badge variant="outline" className="h-6 px-2 text-xs leading-6">
                                <Clock3 className="mr-1 h-3.5 w-3.5" />
                                预计通读 {estimatedReadingMinutes} 分钟
                            </Badge>
                            {isAnalyzing && (
                                <Badge className="h-6 px-2 text-xs leading-6">
                                    深度分析中
                                </Badge>
                            )}
                        </div>
                    </div>
                    <div className="flex items-center gap-2 self-start">
                        {chapters.length > 0 && (
                            <Button type="button" variant="outline" size="sm" onClick={handleDownload} title="下载原著">
                                <Download className="mr-2 h-4 w-4" />
                                下载文本
                            </Button>
                        )}
                        {chapters.length > 0 && onClear && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="text-muted-foreground hover:text-destructive"
                                title="清除并重新上传"
                                onClick={() => setShowClearDialog(true)}
                            >
                                <Trash2 className="mr-2 h-4 w-4" />
                                清除重传
                            </Button>
                        )}
                    </div>
                </div>
            </div>

            {chapters.length === 0 ? (
                <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
                    <NovelUploadZone
                        isUploading={isUploading}
                        uploadStatus={uploadStatus}
                        onFileUpload={onFileUpload}
                    />
                    <div className="rounded-xl border bg-card p-4">
                        <h4 className="mb-2 text-sm font-semibold text-foreground">上传建议</h4>
                        <ul className="space-y-2 text-sm leading-6 text-muted-foreground">
                            <li>优先上传章节边界清晰的 `txt`/`md` 文件。</li>
                            <li>建议先清洗目录、广告或版权声明，减少噪声。</li>
                            <li>上传完成后执行“系列圣经”分析，再进入分集规划。</li>
                        </ul>
                    </div>
                </div>
            ) : (
                <div className="grid min-h-0 flex-1 gap-4 xl:grid-cols-[minmax(0,2.4fr)_minmax(320px,1fr)]">
                    <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card shadow-sm">
                        <div className="flex items-center justify-between border-b bg-muted/20 p-3">
                            <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                                <FileText className="h-4 w-4 text-primary" />
                                章节列表
                            </span>
                            <Badge variant="outline" className="h-6 px-2 text-xs leading-6">
                                {filteredChapters.length}/{chapters.length} 章
                            </Badge>
                        </div>
                        <div className="border-b p-3">
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={searchKeyword}
                                    onChange={(event) => setSearchKeyword(event.target.value)}
                                    placeholder="搜索章节标题或正文关键词"
                                    className="pl-10"
                                />
                            </div>
                        </div>
                        <div className="min-h-0 flex-1">
                            <ChapterList
                                chapters={filteredChapters}
                                onChapterClick={handleChapterClick}
                            />
                        </div>
                    </div>

                    <div className="space-y-4">
                        {!hideStoryBible && (
                            <StoryBibleCard
                                storyBible={storyBible}
                                isAnalyzing={isAnalyzing}
                                analysisStatus={analysisStatus}
                                onAnalyze={onAnalyze}
                                onViewDetails={onViewStoryBible}
                            />
                        )}
                        <div className="rounded-xl border bg-card p-4">
                            <h4 className="mb-2 text-sm font-semibold text-foreground">当前解析状态</h4>
                            <div className="space-y-2 text-sm leading-6 text-muted-foreground">
                                <p>已加载 {chapters.length} 个章节，可点击章节进入全文阅读。</p>
                                <p>检索后仅影响当前视图，不会修改原始章节数据。</p>
                                {analysisStatus && (
                                    <p className="rounded-md bg-muted/40 px-2 py-1 text-xs leading-6">
                                        分析进度：{analysisStatus}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <ConfirmDialog
                open={showClearDialog}
                onClose={() => setShowClearDialog(false)}
                onConfirm={handleConfirmClear}
                title="确定要清除小说内容吗？"
                message="此操作将清除已解析的章节和原著内容，以便您重新上传。但已生成的剧集和故事大纲不会被删除。"
                confirmText="清除内容"
                variant="destructive"
            />

            {/* Chapter Reader Dialog */}
            {chapters.length > 0 && (
                <ChapterViewerDialog
                    open={showChapterViewer}
                    onOpenChange={setShowChapterViewer}
                    chapters={chapters}
                    initialChapterId={selectedChapterId}
                    storyBible={storyBible}
                />
            )}
        </div>
    );
}
