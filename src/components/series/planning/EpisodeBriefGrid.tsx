"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui";
import { EpisodeBriefCard } from "./EpisodeBriefCard";
import type { EpisodeBrief } from "@/types/planning";

interface EpisodeBriefGridProps {
    briefs: EpisodeBrief[];
    onAddBrief: () => void;
    onEditBrief: (brief: EpisodeBrief) => void;
    onDeleteBrief: (id: string) => void;
}

export function EpisodeBriefGrid({ briefs, onAddBrief, onEditBrief, onDeleteBrief }: EpisodeBriefGridProps) {
    if (!briefs || briefs.length === 0) {
        return (
            <div className="text-center py-12 border-2 border-dashed rounded-xl bg-card/50">
                <p className="text-muted-foreground font-medium mb-4">No episode briefs yet</p>
                <Button onClick={onAddBrief}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create First Episode
                </Button>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h3 className="text-lg font-medium">Episode Breakdown ({briefs.length})</h3>
                <Button size="sm" onClick={onAddBrief}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Episode
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {briefs.map((brief) => (
                    <EpisodeBriefCard
                        key={brief.id}
                        brief={brief}
                        onEdit={onEditBrief}
                        onDelete={onDeleteBrief}
                    />
                ))}
            </div>
        </div>
    );
}
