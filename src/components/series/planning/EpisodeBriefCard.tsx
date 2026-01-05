"use client";

import { Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import type { EpisodeBrief } from "@/types/planning";

interface EpisodeBriefCardProps {
    brief: EpisodeBrief;
    onEdit: (brief: EpisodeBrief) => void;
    onDelete: (id: string) => void;
}

const STATUS_COLORS: Record<string, string> = {
    approved: "bg-green-500/10 text-green-500 border-green-500/20",
    generated: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    draft: "bg-muted text-muted-foreground border-border",
};

export function EpisodeBriefCard({ brief, onEdit, onDelete }: EpisodeBriefCardProps) {
    const statusColor = STATUS_COLORS[brief.status] || STATUS_COLORS.draft;

    return (
        <div className="group relative p-4 rounded-xl border bg-card hover:border-primary/50 transition-colors">
            <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                    <span className="text-sm font-mono text-muted-foreground">E{brief.episodeNumber}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${statusColor}`}>
                        {brief.status}
                    </span>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onEdit(brief)}>
                        <Edit className="h-3 w-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => onDelete(brief.id)}>
                        <Trash2 className="h-3 w-3" />
                    </Button>
                </div>
            </div>

            <h4 className="font-medium mb-2">{brief.title || `Episode ${brief.episodeNumber}`}</h4>
            <p className="text-sm text-muted-foreground line-clamp-3 mb-3">
                {brief.synopsis}
            </p>

            {brief.plotThreadActions != null && (
                <div className="space-y-1">
                    <div className="text-xs text-muted-foreground">
                        Plot Threads Actions: {JSON.stringify(brief.plotThreadActions).length > 2 ? "Yes" : "None"}
                    </div>
                </div>
            )}
        </div>
    );
}
