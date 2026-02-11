"use client";

import { EpisodeBrief } from "@/types/planning";
import { StoryArc } from "@/lib/ai/story/types";
import { PlanningKanbanBoard } from "./PlanningKanbanBoard";

interface EpisodeBoardViewProps {
    briefs: EpisodeBrief[];
    arcs: StoryArc[];
    onAddBrief: (arcId?: string) => void;
    onEditBrief: (brief: EpisodeBrief) => void;
    onDeleteBrief: (id: string) => void;
    onCreateEpisode: (brief: EpisodeBrief) => void;
    onExpandToStory: (brief: EpisodeBrief) => void;
    onReorder: (briefs: EpisodeBrief[]) => void;
}

export function EpisodeBoardView({
    briefs,
    arcs,
    onAddBrief,
    onEditBrief,
    onDeleteBrief,
    onCreateEpisode,
    onExpandToStory,
    onReorder
}: EpisodeBoardViewProps) {
    return (
        <div className="h-full">
            <PlanningKanbanBoard
                briefs={briefs}
                arcs={arcs}
                onAddBrief={onAddBrief}
                onEditBrief={onEditBrief}
                onDeleteBrief={onDeleteBrief}
                onCreateEpisode={onCreateEpisode}
                onExpandToStory={onExpandToStory}
                onReorder={onReorder}
            />
        </div>
    );
}
