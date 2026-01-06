"use client";

import { useState } from "react";
import { Loader2, FileText, Clapperboard } from "lucide-react";
import { SeriesOutlinePanel } from "./SeriesOutlinePanel";
import { EpisodeBriefGrid } from "./EpisodeBriefGrid";
import { EpisodeBriefEditModal } from "./EpisodeBriefEditModal";
import { AutoSplitModal } from "./AutoSplitModal";
import { ProductionDashboard } from "./ProductionDashboard";
import { PlanningToolbar } from "./PlanningToolbar";
import { useSeriesOutline } from "@/hooks/useSeriesOutline";
import { useEpisodeBriefs } from "@/hooks/useEpisodeBriefs";
import type { EpisodeBrief } from "@/types/planning";

interface SeriesPlanningTabProps {
    seriesId: string;
}

type PlanningView = "planning" | "production";

export function SeriesPlanningTab({ seriesId }: SeriesPlanningTabProps) {
    // Data hooks
    const {
        briefs,
        isLoading: isBriefsLoading,
        addBrief,
        updateBrief,
        deleteBrief,
        batchCreateEpisodes,
        refreshBriefs,
    } = useEpisodeBriefs({ seriesId });

    const {
        outline,
        isLoading: isOutlineLoading,
        isSaving: isOutlineSaving,
        updateOutline,
        saveOutline,
    } = useSeriesOutline({ seriesId });

    // View state
    const [activeView, setActiveView] = useState<PlanningView>("planning");
    const [viewMode, setViewMode] = useState<"split" | "full">("split");

    // Modal state
    const [isAutoSplitOpen, setIsAutoSplitOpen] = useState(false);
    const [editingBrief, setEditingBrief] = useState<EpisodeBrief | null>(null);

    // Selection state for batch operations
    const [selectedBriefIds, setSelectedBriefIds] = useState<Set<string>>(new Set());

    // Handlers
    const handleSelectionChange = (id: string, selected: boolean) => {
        const newSet = new Set(selectedBriefIds);
        if (selected) newSet.add(id);
        else newSet.delete(id);
        setSelectedBriefIds(newSet);
    };

    const handleBatchCreate = async () => {
        if (selectedBriefIds.size === 0) return;
        await batchCreateEpisodes(Array.from(selectedBriefIds));
        setSelectedBriefIds(new Set());
        refreshBriefs();
    };

    const handleEditBrief = (brief: EpisodeBrief) => {
        setEditingBrief(brief);
    };

    const handleSaveBrief = async (id: string, data: Partial<EpisodeBrief>): Promise<boolean> => {
        return await updateBrief(id, data);
    };

    const handleBriefsGenerated = () => {
        refreshBriefs();
        setIsAutoSplitOpen(false);
    };

    const isLoading = isBriefsLoading || isOutlineLoading;

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-96">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    return (
        <div className="flex flex-col h-[calc(100vh-140px)] -m-6 lg:-m-10">
            {/* Toolbar with View Tabs */}
            <PlanningToolbar
                onSave={saveOutline}
                isSaving={isOutlineSaving}
                onAutoSplit={() => setIsAutoSplitOpen(true)}
                onBatchCreate={handleBatchCreate}
                canBatchCreate={selectedBriefIds.size > 0}
                isCreatingEpisodes={false}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                onAddBrief={addBrief}
                hasSelection={selectedBriefIds.size > 0}
                selectionCount={selectedBriefIds.size}
                activeView={activeView}
                onViewChange={setActiveView}
            />

            {/* Main Content Area */}
            {activeView === "planning" ? (
                <div className="flex-1 flex overflow-hidden">
                    {/* Left Column: Outline (Visible in split mode) */}
                    {viewMode === "split" && (
                        <div className="w-full lg:w-[400px] xl:w-[480px] border-r bg-muted/10 overflow-y-auto custom-scrollbar flex flex-col">
                            <div className="p-6">
                                <SeriesOutlinePanel
                                    outline={outline}
                                    onChange={updateOutline}
                                    isSaving={isOutlineSaving}
                                />
                            </div>
                        </div>
                    )}

                    {/* Right Column: Episode Grid */}
                    <div className="flex-1 overflow-y-auto bg-background p-6 custom-scrollbar">
                        <div className="max-w-[1600px] mx-auto">
                            <EpisodeBriefGrid
                                briefs={briefs}
                                seriesId={seriesId}
                                onAddBrief={addBrief}
                                onEditBrief={handleEditBrief}
                                onDeleteBrief={deleteBrief}
                                selectedIds={selectedBriefIds}
                                onSelectionChange={handleSelectionChange}
                                onBatchCreate={batchCreateEpisodes}
                            />
                        </div>
                    </div>
                </div>
            ) : (
                /* Production Dashboard View */
                <div className="flex-1 overflow-y-auto bg-background p-6 lg:p-10 custom-scrollbar">
                    <div className="max-w-[1600px] mx-auto">
                        <ProductionDashboard seriesId={seriesId} />
                    </div>
                </div>
            )}

            {/* Modals */}
            <EpisodeBriefEditModal
                brief={editingBrief}
                open={!!editingBrief}
                onClose={() => setEditingBrief(null)}
                onSave={handleSaveBrief}
            />

            <AutoSplitModal
                seriesId={seriesId}
                open={isAutoSplitOpen}
                onClose={() => setIsAutoSplitOpen(false)}
                onBriefsGenerated={handleBriefsGenerated}
                initialText={outline.rawOutline}
            />
        </div>
    );
}
