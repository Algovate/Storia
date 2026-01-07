"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { SeriesOutlinePanel } from "./SeriesOutlinePanel";
import { EpisodeBriefGrid } from "./EpisodeBriefGrid";
import { EpisodeBriefEditModal } from "./EpisodeBriefEditModal";
import { AutoSplitModal } from "./AutoSplitModal";
import { PlanningToolbar } from "./PlanningToolbar";
import { FloatingActionBar } from "./FloatingActionBar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui";
import { useSeriesOutline } from "@/hooks/useSeriesOutline";
import { useEpisodeBriefs } from "@/hooks/useEpisodeBriefs";
import type { EpisodeBrief } from "@/types/planning";

interface SeriesPlanningTabProps {
    seriesId: string;
}

export function SeriesPlanningTab({ seriesId }: SeriesPlanningTabProps) {
    const toast = useToast();

    // Data hooks
    const {
        briefs,
        isLoading: isBriefsLoading,
        addBrief,
        updateBrief,
        deleteBrief,
        reorderBriefs,
        createEpisodeFromBrief,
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
    const [isOutlineVisible, setIsOutlineVisible] = useState(true);

    // Modal state
    const [isAutoSplitOpen, setIsAutoSplitOpen] = useState(false);
    const [editingBrief, setEditingBrief] = useState<EpisodeBrief | null>(null);
    const [briefToDelete, setBriefToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Handlers
    const handleSaveOutline = async () => {
        const result = await saveOutline();
        if (result.success) {
            toast.success("大纲已保存");
        } else if (result.message) {
            toast.error(result.message);
        }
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

    const handleReorder = async (briefIds: string[]) => {
        await reorderBriefs(briefIds);
    };

    const handleCreateEpisode = async (brief: EpisodeBrief) => {
        await createEpisodeFromBrief(brief.id);
        refreshBriefs();
    };

    const handleDeleteClick = (id: string) => {
        setBriefToDelete(id);
    };

    const handleConfirmDelete = async () => {
        if (!briefToDelete) return;

        setIsDeleting(true);
        try {
            await deleteBrief(briefToDelete);
            setBriefToDelete(null);
        } finally {
            setIsDeleting(false);
        }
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
            {/* Toolbar */}
            <PlanningToolbar
                onSave={handleSaveOutline}
                isSaving={isOutlineSaving}
                onAutoSplit={() => setIsAutoSplitOpen(true)}
                onAddBrief={addBrief}
                isOutlineVisible={isOutlineVisible}
                onToggleOutline={() => setIsOutlineVisible(!isOutlineVisible)}
            />

            {/* Main Content Area - 2 Panel Layout */}
            <div className="flex-1 flex overflow-hidden">
                {/* Left Panel: Outline (Collapsible) */}
                {isOutlineVisible && (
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

                {/* Right Panel: Episode Grid (Always Visible) */}
                <div className="flex-1 overflow-y-auto bg-background p-6 custom-scrollbar">
                    <div className="max-w-[1600px] mx-auto">
                        <EpisodeBriefGrid
                            briefs={briefs}
                            seriesId={seriesId}
                            onAddBrief={addBrief}
                            onEditBrief={handleEditBrief}
                            onDeleteBrief={handleDeleteClick}
                            onReorder={handleReorder}
                            onCreateEpisode={handleCreateEpisode}
                        />
                    </div>
                </div>
            </div>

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

            <ConfirmDialog
                open={!!briefToDelete}
                onClose={() => setBriefToDelete(null)}
                onConfirm={handleConfirmDelete}
                title="删除分集规划"
                message="确定要删除这个分集规划吗？此操作无法撤销。"
                confirmText="删除"
                variant="destructive"
                isLoading={isDeleting}
            />

            {/* Mobile FAB */}
            <FloatingActionBar
                onAddBrief={addBrief}
                onAutoSplit={() => setIsAutoSplitOpen(true)}
            />
        </div>
    );
}
