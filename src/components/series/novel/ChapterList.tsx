import { ParsedChapter } from "@/lib/ai/story/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/Badge";

interface ChapterListProps {
    chapters: ParsedChapter[];
    onChapterClick?: (chapterId: string) => void;
}

export function ChapterList({ chapters, onChapterClick }: ChapterListProps) {
    if (chapters.length === 0) {
        return (
            <div className="p-8 text-center text-sm text-muted-foreground">
                暂无已解析章节。
            </div>
        );
    }

    return (
        <ScrollArea className="h-full">
            <div className="divide-y">
                {chapters.map((chapter) => (
                    <div
                        key={chapter.id}
                        className="p-3 hover:bg-muted/50 transition-colors cursor-pointer text-sm"
                        onClick={() => onChapterClick?.(chapter.id)}
                    >
                        <div className="flex items-center justify-between mb-1">
                            <span className="font-medium truncate pr-2">{chapter.title}</span>
                            <Badge variant="outline" className="text-[10px] shrink-0">
                                {chapter.wordCount} 字
                            </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground line-clamp-2">
                            {chapter.content.slice(0, 100)}...
                        </div>
                    </div>
                ))}
            </div>
        </ScrollArea>
    );
}
