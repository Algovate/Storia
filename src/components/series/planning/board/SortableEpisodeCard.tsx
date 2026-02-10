"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { EpisodeBriefCard } from "../EpisodeBriefCard";
import type { EpisodeBrief } from "@/types/planning";

interface SortableEpisodeCardProps {
    brief: EpisodeBrief;
    arcName?: string;
    onEdit: (brief: EpisodeBrief) => void;
    onDelete: (id: string) => void;
    onCreateEpisode?: () => void;
    onExpandToStory?: () => void;
}

export function SortableEpisodeCard(props: SortableEpisodeCardProps) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: props.brief.id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        touchAction: "none", // Prevent scrolling on mobile while dragging
    };

    return (
        <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
            <EpisodeBriefCard
                {...props}
                className={isDragging ? "ring-2 ring-primary ring-opacity-50" : ""}
            />
        </div>
    );
}
