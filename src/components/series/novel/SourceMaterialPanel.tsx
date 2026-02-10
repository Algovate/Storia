import { BookOpen, FileText, Download } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ParsedChapter } from "@/lib/ai/story/types";
import { ChapterList } from "./ChapterList";
import { NovelUploadZone } from "./NovelUploadZone";
import { StoryBibleCard } from "./StoryBibleCard";

interface SourceMaterialPanelProps {
    seriesId: string;
    chapters: ParsedChapter[];
    isUploading: boolean;
    onFileUpload: (file: File) => Promise<void>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    storyBible: any;
    isAnalyzing: boolean;
    onAnalyze: () => Promise<void>;
}

export function SourceMaterialPanel({
    seriesId,
    chapters,
    isUploading,
    onFileUpload,
    storyBible,
    isAnalyzing,
    onAnalyze
}: SourceMaterialPanelProps) {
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

    return (
        <div className="w-1/3 flex flex-col gap-4">
            <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-primary" />
                    <h3 className="font-semibold text-foreground">原著内容</h3>
                </div>
                {chapters.length > 0 && (
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={handleDownload} title="下载原著">
                        <Download className="w-4 h-4" />
                    </Button>
                )}
            </div>

            {chapters.length === 0 ? (
                <NovelUploadZone
                    isUploading={isUploading}
                    onFileUpload={onFileUpload}
                />
            ) : (
                <div className="flex-1 flex flex-col gap-4 overflow-hidden">
                    <StoryBibleCard
                        storyBible={storyBible}
                        isAnalyzing={isAnalyzing}
                        onAnalyze={onAnalyze}
                    />

                    {/* Chapter List */}
                    <div className="flex-1 border rounded-lg bg-card overflow-hidden flex flex-col shadow-sm">
                        <div className="p-3 border-b bg-muted/30 flex justify-between items-center">
                            <span className="text-xs font-medium text-muted-foreground flex items-center gap-2">
                                <FileText className="w-3.5 h-3.5" />
                                章节列表
                            </span>
                            <Badge variant="outline" className="text-[10px] py-0 h-5">
                                {chapters.length} 章
                            </Badge>
                        </div>
                        <div className="flex-1 overflow-hidden">
                            <ChapterList chapters={chapters} />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
