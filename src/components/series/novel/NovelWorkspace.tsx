"use client";

import { BookOpen, Layers, FileText } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { ParsedChapter, StoryArc } from "@/lib/ai/story/types";
import { ChapterList } from "./ChapterList";
import { ArcPlanner } from "./ArcPlanner";
import { useNovelData } from "@/hooks/useNovelData";
import { NovelUploadZone } from "./NovelUploadZone";
import { StoryBibleCard } from "./StoryBibleCard";

interface NovelWorkspaceProps {
    seriesId: string;
    initialChapters?: ParsedChapter[];
    initialArcs?: StoryArc[];
    onEpisodesGenerated?: () => void;
}

export function NovelWorkspace({ seriesId, initialChapters = [], initialArcs = [], onEpisodesGenerated }: NovelWorkspaceProps) {
    const {
        chapters,
        arcs,
        setArcs,
        isUploading,
        parseFile,
        isAnalyzing,
        analyzeNovel,
        storyBible
    } = useNovelData({ seriesId, initialChapters, initialArcs });

    return (
        <div className="flex h-[calc(100vh-100px)] gap-4">
            {/* Left: Chapter List / Source Material */}
            <div className="w-1/3 flex flex-col gap-4">
                <div className="flex items-center gap-2 px-1">
                    <BookOpen className="w-4 h-4 text-primary" />
                    <h3 className="font-semibold text-foreground">原著内容</h3>
                </div>

                {chapters.length === 0 ? (
                    <NovelUploadZone
                        isUploading={isUploading}
                        onFileUpload={parseFile}
                    />
                ) : (
                    <div className="flex-1 flex flex-col gap-4 overflow-hidden">
                        <StoryBibleCard
                            storyBible={storyBible}
                            isAnalyzing={isAnalyzing}
                            onAnalyze={analyzeNovel}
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

            {/* Right: Arc Planner / Episode Planning */}
            <div className="flex-1 flex flex-col border rounded-lg bg-card">
                <div className="p-4 border-b">
                    <h3 className="font-semibold flex items-center gap-2">
                        <Layers className="w-4 h-4" />
                        剧情规划
                    </h3>
                </div>
                <div className="flex-1 overflow-hidden p-4">
                    {chapters.length > 0 ? (
                        <ArcPlanner
                            seriesId={seriesId}
                            chapters={chapters}
                            initialArcs={arcs}
                            onArcsUpdated={setArcs}
                            onEpisodesGenerated={onEpisodesGenerated}
                            // @ts-ignore
                            storyBible={storyBible}
                        />
                    ) : (
                        <div className="h-full flex items-center justify-center text-muted-foreground">
                            请先上传小说以开始规划
                        </div>
                    )}
                </div>
            </div>
        </div >
    );
}

