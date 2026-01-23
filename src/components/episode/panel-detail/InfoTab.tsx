"use client";

import type { Panel, SeriesItem, EpisodeItem, Character } from "@/types/episode";
import { ContextSummaryCard } from "./info-tab/ContextSummaryCard";
import { PanelPositionSection } from "./info-tab/PanelPositionSection";
import { SceneInfoSection } from "./info-tab/SceneInfoSection";
import { StorySummarySection } from "./info-tab/StorySummarySection";
import { TraceabilitySectionWrapper } from "./info-tab/TraceabilitySectionWrapper";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface InfoTabProps {
    panel: Panel;
    onPanelChange?: (field: string, value: string) => void;
    seriesItems?: SeriesItem[];
    episodeItems?: EpisodeItem[];
    characters?: Character[];
    storySummary?: string | null;
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function InfoTab(props: InfoTabProps) {
    const { panel, onPanelChange, seriesItems = [], episodeItems = [], characters = [], storySummary } = props;

    const handleItemsChange = async (itemIds: string[]) => {
        try {
            const response = await fetch(
                `/api/episodes/${panel.episodeId}/panels/${panel.id}/items`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ itemIds })
                }
            );

            if (!response.ok) {
                throw new Error('Failed to update items');
            }

            window.location.reload();
        } catch (error) {
            console.error('Error updating items:', error);
        }
    };

    return (
        <div className="space-y-3">
            {/* Panel Position - Always visible */}
            <PanelPositionSection panel={panel} />

            {/* Main Context: Location, Characters, Items */}
            <ContextSummaryCard
                panel={panel}
                characters={characters || []}
                seriesItems={seriesItems}
                episodeItems={episodeItems}
                onPanelChange={onPanelChange}
                onItemsChange={onPanelChange ? handleItemsChange : undefined}
            />

            {/* Scene Information */}
            <SceneInfoSection panel={panel} />

            {/* Story Summary */}
            <StorySummarySection storySummary={storySummary} />

            {/* Traceability - Only show if editable */}
            {onPanelChange && (
                <TraceabilitySectionWrapper panel={panel} onPanelChange={onPanelChange} />
            )}
        </div>
    );
}
