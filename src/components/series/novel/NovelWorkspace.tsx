"use client";

import { Layers } from "lucide-react";
import { ParsedChapter, StoryArc } from "@/lib/ai/story/types";
import { ArcPlanner } from "./ArcPlanner";
import { useNovelData } from "@/hooks/useNovelData";
import { SourceMaterialPanel } from "./SourceMaterialPanel";

interface NovelWorkspaceProps {
    seriesId: string;
    initialChapters?: ParsedChapter[];
    initialArcs?: StoryArc[];
    onEpisodesGenerated?: () => void;
    onChapterParsed?: () => void;
}

export function NovelWorkspace({ seriesId, initialChapters = [], initialArcs = [], onEpisodesGenerated, onChapterParsed }: NovelWorkspaceProps) {
    const {
        chapters,
        arcs,
        setArcs,
        isUploading,
        uploadStatus,
        parseFile,
        isAnalyzing,
        analysisStatus,
        analyzeNovel,
        storyBible,
        clearNovel
    } = useNovelData({ seriesId, initialChapters, initialArcs, onChapterParsed });

    return (
        <div className="flex h-[calc(100vh-100px)] gap-4">
            <SourceMaterialPanel
                seriesId={seriesId}
                chapters={chapters}
                isUploading={isUploading}
                uploadStatus={uploadStatus}
                onFileUpload={parseFile}
                storyBible={storyBible}
                isAnalyzing={isAnalyzing}
                analysisStatus={analysisStatus}
                onAnalyze={analyzeNovel}
                onClear={clearNovel}
            />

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

