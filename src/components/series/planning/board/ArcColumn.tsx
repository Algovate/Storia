"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { SortableEpisodeCard } from "./SortableEpisodeCard";
import type { EpisodeBrief } from "@/types/planning";
import { MoreHorizontal, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface ArcColumnProps {
    id: string;
    title: string;
    description?: string;
    briefs: EpisodeBrief[];
    onAddBrief: () => void;
    onEditBrief: (brief: EpisodeBrief) => void;
    onDeleteBrief: (id: string) => void;
    onCreateEpisode: (brief: EpisodeBrief) => void;
    onExpandToStory: (brief: EpisodeBrief) => void;
    className?: string;
}

export function ArcColumn({
    id,
    title,
    description,
    briefs,
    onAddBrief,
    onEditBrief,
    onDeleteBrief,
    onCreateEpisode,
    onExpandToStory,
    className
}: ArcColumnProps) {
    const { setNodeRef } = useDroppable({ id });

    return (
        <div
            ref={setNodeRef}
            className={`flex flex-col h-full bg-muted/30 rounded-xl border border-border/50 ${className || ""}`}
        >
            {/* Column Header */}
            <div className="p-3 border-b flex items-start justify-between bg-card/50 rounded-t-xl shrink-0">
                <div className="space-y-1 min-w-0">
                    <h4 className="font-semibold text-sm truncate" title={title}>
                        {title}
                    </h4>
                    {description && (
                        <p className="text-xs text-muted-foreground truncate max-w-[200px]" title={description}>
                            {description}
                        </p>
                    )}
                    <div className="text-xs text-muted-foreground pt-1">
                        {briefs.length} 集
                    </div>
                </div>
                <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onAddBrief}>
                        <Plus className="h-3.5 w-3.5" />
                    </Button>
                    {/* Placeholder for Arc Menu Actions */}
                    <Button variant="ghost" size="icon" className="h-6 w-6">
                        <MoreHorizontal className="h-3.5 w-3.5" />
                    </Button>
                </div>
            </div>

            {/* Droppable Area */}
            <div className="flex-1 p-2 space-y-2 overflow-y-auto custom-scrollbar min-h-[100px]">
                <SortableContext
                    items={briefs.map(b => b.id)}
                    strategy={verticalListSortingStrategy}
                >
                    {briefs.map(brief => (
                        <SortableEpisodeCard
                            key={brief.id}
                            brief={brief}
                            onEdit={onEditBrief}
                            onDelete={onDeleteBrief}
                            onCreateEpisode={() => onCreateEpisode(brief)}
                            onExpandToStory={() => onExpandToStory(brief)}
                        />
                    ))}
                </SortableContext>

                {briefs.length === 0 && (
                    <div className="h-24 flex items-center justify-center text-xs text-muted-foreground border-2 border-dashed border-muted rounded-lg">
                        拖拽至此或点击 + 添加
                    </div>
                )}
            </div>
        </div>
    );
}
