"use client";

import { StoryArc, StoryKnowledgeBase } from "@/lib/ai/story/types";
import { Button } from "@/components/ui/Button";
import { BookOpen } from "lucide-react";
import { OutlineWorldColumn } from "./OutlineWorldColumn";
import { OutlineCharacterColumn } from "./OutlineCharacterColumn";
import { OutlineArcColumn } from "./OutlineArcColumn";
import { Badge } from "@/components/ui/Badge";

interface SeriesOutlinePanelProps {
    seriesId: string;
    storyBible?: StoryKnowledgeBase;
    arcs?: StoryArc[];
    onPlanArcs?: () => void;
    isPlanningArcs?: boolean;
}

export function SeriesOutlinePanel({
    seriesId,
    storyBible,
    arcs = [],
    onPlanArcs,
    isPlanningArcs = false,
}: SeriesOutlinePanelProps) {


    if (!storyBible) {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-center border-2 border-dashed rounded-lg bg-muted/20 h-96">
                <BookOpen className="w-12 h-12 text-muted-foreground mb-4 opacity-50" />
                <h3 className="text-xl font-medium mb-2 tracking-tight">大纲尚未生成</h3>
                <p className="text-muted-foreground mb-6 max-w-sm text-sm leading-relaxed">
                    请先在“原著内容”标签页完成深度分析，生成系列圣经 (Series Bible)。
                </p>
                <Button variant="outline">
                    前往分析
                </Button>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-12 gap-6 h-full p-6 overflow-hidden">
            {/* Left Column: Context & World (25%) */}
            <OutlineWorldColumn storyBible={storyBible} />

            {/* Middle Column: Characters (25%) */}
            <OutlineCharacterColumn seriesId={seriesId} storyBible={storyBible} />

            {/* Right Column: Narrative Structure (50%) */}
            <OutlineArcColumn arcs={arcs} onPlanArcs={onPlanArcs} isPlanning={isPlanningArcs} />
        </div>
    );
}
