import { useState } from "react";
import { BookOpen, FileText, Download, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    storyBible: any;
    isAnalyzing: boolean;
    analysisStatus?: string;
    onAnalyze: () => Promise<void>;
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
    onClear,
    className,
    hideStoryBible = false
}: SourceMaterialPanelProps) {
    const [showClearDialog, setShowClearDialog] = useState(false);
    const [showChapterViewer, setShowChapterViewer] = useState(false);
    const [selectedChapterId, setSelectedChapterId] = useState<string>();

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
        <div className={`flex flex-col gap-4 ${className || "w-full"}`}>
            <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-primary" />
                    <h3 className="font-semibold text-foreground">原著内容</h3>
                </div>
                <div className="flex items-center gap-1">
                    {chapters.length > 0 && onClear && (
                        <>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                                title="清除并重新上传"
                                onClick={() => setShowClearDialog(true)}
                            >
                                <Trash2 className="w-4 h-4" />
                            </Button>

                            <ConfirmDialog
                                open={showClearDialog}
                                onClose={() => setShowClearDialog(false)}
                                onConfirm={handleConfirmClear}
                                title="确定要清除小说内容吗？"
                                message="此操作将清除已解析的章节和原著内容，以便您重新上传。但已生成的剧集和故事大纲不会被删除。"
                                confirmText="清除内容"
                                variant="destructive"
                            />
                        </>
                    )}
                    {chapters.length > 0 && (
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={handleDownload} title="下载原著">
                            <Download className="w-4 h-4" />
                        </Button>
                    )}
                </div>
            </div>

            {chapters.length === 0 ? (
                <NovelUploadZone
                    isUploading={isUploading}
                    uploadStatus={uploadStatus}
                    onFileUpload={onFileUpload}
                />
            ) : (
                <div className="flex-1 flex flex-col gap-4 overflow-hidden">
                    {!hideStoryBible && (
                        <StoryBibleCard
                            storyBible={storyBible}
                            isAnalyzing={isAnalyzing}
                            analysisStatus={analysisStatus}
                            onAnalyze={onAnalyze}
                        />
                    )}

                    {/* Chapter List */}
                    <div className="flex-1 border rounded-lg bg-card overflow-hidden flex flex-col shadow-sm h-full min-h-0">
                        <div className="p-3 border-b bg-muted/30 flex justify-between items-center shrink-0">
                            <span className="text-xs font-medium text-muted-foreground flex items-center gap-2">
                                <FileText className="w-3.5 h-3.5" />
                                章节列表
                            </span>
                            <Badge variant="outline" className="text-[10px] py-0 h-5">
                                {chapters.length} 章
                            </Badge>
                        </div>
                        <div className="flex-1 overflow-hidden relative">
                            <div className="absolute inset-0">
                                <ChapterList
                                    chapters={chapters}
                                    onChapterClick={handleChapterClick}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            )}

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
