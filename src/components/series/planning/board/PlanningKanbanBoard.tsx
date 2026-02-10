"use client";

import { useMemo, useState } from "react";
import {
    DndContext,
    DragOverlay,
    useSensor,
    useSensors,
    PointerSensor,
    DragStartEvent,
    DragEndEvent,
    DragOverEvent,
    closestCorners
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { EpisodeBrief } from "@/types/planning";
import { StoryArc } from "@/lib/ai/story/types";
import { ArcColumn } from "./ArcColumn";
import { EpisodeBriefCard } from "../EpisodeBriefCard";
import { SortableEpisodeCard } from "./SortableEpisodeCard";

interface PlanningKanbanBoardProps {
    briefs: EpisodeBrief[];
    arcs: StoryArc[];
    onAddBrief: (arcId?: string) => void;
    onEditBrief: (brief: EpisodeBrief) => void;
    onDeleteBrief: (id: string) => void;
    onCreateEpisode: (brief: EpisodeBrief) => void;
    onExpandToStory: (brief: EpisodeBrief) => void;
    onReorder: (briefs: EpisodeBrief[]) => void;
}

export function PlanningKanbanBoard({
    briefs,
    arcs,
    onAddBrief,
    onEditBrief,
    onDeleteBrief,
    onCreateEpisode,
    onExpandToStory,
    onReorder
}: PlanningKanbanBoardProps) {
    const [activeId, setActiveId] = useState<string | null>(null);

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 5,
            },
        })
    );

    // Group briefs by arcId
    const columns = useMemo(() => {
        const grouped: Record<string, EpisodeBrief[]> = {
            unassigned: []
        };

        // Initialize arc groups
        arcs.forEach(arc => {
            grouped[arc.id] = [];
        });

        // Distribute briefs
        briefs.forEach(brief => {
            if (brief.arcId && grouped[brief.arcId]) {
                grouped[brief.arcId].push(brief);
            } else {
                grouped.unassigned.push(brief);
            }
        });

        return grouped;
    }, [briefs, arcs]);

    const activeBrief = useMemo(() => {
        return briefs.find(b => b.id === activeId);
    }, [activeId, briefs]);

    const handleDragStart = (event: DragStartEvent) => {
        setActiveId(event.active.id as string);
    };

    const handleDragOver = (event: DragOverEvent) => {
        // Optional: Could handle complex over interactions here if needed
        // For simple lists, DragEnd is enough usually, but DragOver is needed for moving between containers visibly
    };

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        setActiveId(null);

        if (!over) return;

        const activeIdStr = active.id as string;
        const overIdStr = over.id as string;

        // Find active item and its container
        const activeItem = briefs.find(b => b.id === activeIdStr);
        if (!activeItem) return;

        const activeContainer = activeItem.arcId || 'unassigned';

        // Find over container
        // If over a container (column), use that id
        // If over an item, use that item's container
        let overContainer = over.data.current?.sortable?.containerId || overIdStr;

        // Check if overId is essentially one of our columns/arcs
        if (arcs.some(a => a.id === overIdStr) || overIdStr === 'unassigned') {
            overContainer = overIdStr;
        } else {
            // It might be an item
            const overItem = briefs.find(b => b.id === overIdStr);
            if (overItem) {
                overContainer = overItem.arcId || 'unassigned';
            }
        }

        // If containers are different, update arcId
        if (activeContainer !== overContainer) {
            // Update the brief locally first (optimistic)
            const newBriefs = briefs.map(b => {
                if (b.id === activeIdStr) {
                    return { ...b, arcId: overContainer === 'unassigned' ? undefined : overContainer };
                }
                return b;
            });

            // Also need to handle reordering logic if targeting specific index?
            // For now, let's just move it to the list.
            // A clearer approach for updating strict order + container change implies we need
            // to re-calculate the whole list order.

            // Reordering logic:
            // 1. Remove from old list
            // 2. Insert into new list at index

            // Only calling onReorder with updated list might be enough if parent handles generic persistence
            onReorder(newBriefs);
        } else {
            // Same container reorder
            if (activeIdStr !== overIdStr) {
                // Standard reorder
                const oldIndex = briefs.findIndex(b => b.id === activeIdStr);
                const newIndex = briefs.findIndex(b => b.id === overIdStr);
                if (oldIndex !== -1 && newIndex !== -1) {
                    onReorder(arrayMove(briefs, oldIndex, newIndex));
                }
            }
        }
    };

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
        >
            <div className="flex h-full gap-4 overflow-x-auto pb-4 px-2">
                <ArcColumn
                    id="unassigned"
                    title="未分配剧集"
                    description="暂未归属于任何剧情弧"
                    briefs={columns.unassigned}
                    onAddBrief={() => onAddBrief()}
                    onEditBrief={onEditBrief}
                    onDeleteBrief={onDeleteBrief}
                    onCreateEpisode={onCreateEpisode}
                    onExpandToStory={onExpandToStory}
                    className="w-80 shrink-0 border-dashed"
                />

                {arcs.map(arc => (
                    <ArcColumn
                        key={arc.id}
                        id={arc.id}
                        title={arc.name}
                        description={arc.description}
                        briefs={columns[arc.id] || []}
                        onAddBrief={() => onAddBrief(arc.id)}
                        onEditBrief={onEditBrief}
                        onDeleteBrief={onDeleteBrief}
                        onCreateEpisode={onCreateEpisode}
                        onExpandToStory={onExpandToStory}
                        className="w-80 shrink-0"
                    />
                ))}
            </div>

            <DragOverlay>
                {activeBrief ? (
                    <EpisodeBriefCard
                        brief={activeBrief}
                        onEdit={() => { }}
                        onDelete={() => { }}
                        className="opacity-90 shadow-xl border-primary bg-background rotate-2 cursor-grabbing w-80"
                    />
                ) : null}
            </DragOverlay>
        </DndContext>
    );
}
