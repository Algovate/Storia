"use client";

import { Loader2 } from "lucide-react";
import { SeriesOutlinePanel } from "./SeriesOutlinePanel";
import { EpisodeBriefGrid } from "./EpisodeBriefGrid";
import { useEpisodeBriefs } from "@/hooks/useEpisodeBriefs";
import type { EpisodeBrief } from "@/types/planning";

interface SeriesPlanningTabProps {
    seriesId: string;
}

export function SeriesPlanningTab({ seriesId }: SeriesPlanningTabProps) {
    const { briefs, isLoading, addBrief, deleteBrief } = useEpisodeBriefs({ seriesId });

    const handleEditBrief = (brief: EpisodeBrief) => {
        // Todo: Open edit modal
        console.log("Edit brief", brief);
        alert(`Editing functionality to be implemented for: ${brief.synopsis}`);
    };

    return (
        <div className="space-y-8">
            <SeriesOutlinePanel seriesId={seriesId} />

            <div className="border-t pt-8">
                {isLoading ? (
                    <div className="flex justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : (
                    <EpisodeBriefGrid
                        briefs={briefs}
                        onAddBrief={addBrief}
                        onEditBrief={handleEditBrief}
                        onDeleteBrief={deleteBrief}
                    />
                )}
            </div>
        </div>
    );
}
