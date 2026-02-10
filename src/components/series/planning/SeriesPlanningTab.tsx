"use client";

import { useState, useMemo } from "react";
import { Loader2 } from "lucide-react";
import { SeriesOutlineForm } from "./SeriesOutlineForm";
import { PlanningKanbanBoard } from "./board/PlanningKanbanBoard";
import { EpisodeBriefEditModal } from "./EpisodeBriefEditModal";
import { StoryPreviewDialog } from "./StoryPreviewDialog";
import { AutoSplitModal } from "./AutoSplitModal";
import { PlanningToolbar, PlanningViewMode } from "./PlanningToolbar";
import { FloatingActionBar } from "./FloatingActionBar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui";
import { useSeriesOutline } from "@/hooks/useSeriesOutline";
import { useEpisodeBriefs } from "@/hooks/useEpisodeBriefs";
import { NovelWorkspace } from "../novel/NovelWorkspace";
import { StoryArc } from "@/lib/ai/story/types";
import type { EpisodeBrief } from "@/types/planning";

// New Hooks
import { useResizableSidebar } from "@/hooks/useResizableSidebar";
import { useStoryGeneration } from "@/hooks/useStoryGeneration";
import { usePlanningActions } from "@/hooks/usePlanningActions";

interface SeriesPlanningTabProps {
    seriesId: string;
    outline?: any; // Optional initial data
}

export function SeriesPlanningTab({ seriesId, outline: initialOutline }: SeriesPlanningTabProps) {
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
        expandBriefToStory,
        refreshBriefs,
        updateEpisodeStory,
    } = useEpisodeBriefs({ seriesId });

    const {
        outline,
        isLoading: isOutlineLoading,
        isSaving: isOutlineSaving,
        updateOutline,
        saveOutline,
        refreshOutline
    } = useSeriesOutline({ seriesId });

    // View state
    const [isOutlineVisible, setIsOutlineVisible] = useState(true);
    const [viewMode, setViewMode] = useState<PlanningViewMode>("board");

    // Extracted Resize Logic
    const { sidebarWidth, startResizing } = useResizableSidebar(450);

    // Modal state
    const [isAutoSplitOpen, setIsAutoSplitOpen] = useState(false);
    const [editingBrief, setEditingBrief] = useState<EpisodeBrief | null>(null);
    const [briefToDelete, setBriefToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Extracted Story Generation Logic
    const {
        expandingBrief,
        isExpanding,
        expandedStory,
        handleExpandToStory,
        handleAcceptStory,
        handleRegenerateStory,
        handleCloseStoryPreview
    } = useStoryGeneration({
        createEpisodeFromBrief,
        expandBriefToStory,
        updateEpisodeStory,
        refreshBriefs
    });

    // Extracted Planning Actions Logic
    const {
        isPlanningArcs,
        handleSmartGenerate
    } = usePlanningActions({
        seriesId,
        viewMode,
        outline,
        saveOutline,
        onOpenAutoSplit: () => setIsAutoSplitOpen(true)
    });

    // Computed state
    const arcs = useMemo<StoryArc[]>(() => {
        if (!outline.parsedArcs) return [];
        try {
            const parsed = typeof outline.parsedArcs === 'string'
                ? JSON.parse(outline.parsedArcs)
                : outline.parsedArcs;
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            console.error("Failed to parse arcs", e);
            return [];
        }
    }, [outline.parsedArcs]);

    const chapters = useMemo<any[]>(() => {
        if (!outline.parsedChapters) return [];
        try {
            const parsed = typeof outline.parsedChapters === 'string'
                ? JSON.parse(outline.parsedChapters)
                : outline.parsedChapters;
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            console.error("Failed to parse chapters", e);
            return [];
        }
    }, [outline.parsedChapters]);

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

    const handleReorder = async (updatedBriefs: EpisodeBrief[]) => {
        const briefIds = updatedBriefs.map(b => b.id);
        const changedArcBriefs = updatedBriefs.filter(nb => {
            const old = briefs.find(ob => ob.id === nb.id);
            return old && old.arcId !== nb.arcId;
        });

        await Promise.all(changedArcBriefs.map(b => updateBrief(b.id, { arcId: b.arcId || null })));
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
                isSaving={isOutlineSaving || isPlanningArcs}
                onAutoSplit={handleSmartGenerate}
                onAddBrief={() => addBrief()}
                isOutlineVisible={isOutlineVisible}
                onToggleOutline={() => setIsOutlineVisible(!isOutlineVisible)}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
            />

            {/* Main Content Area - Resizable Split Layout */}
            <div className="flex-1 flex overflow-hidden relative">
                {/* Left Panel: Outline (Collapsible) */}
                <div
                    className={`border-r bg-muted/10 flex flex-col transition-all duration-300 ease-in-out relative z-10 ${isOutlineVisible ? "" : "w-0 opacity-0 overflow-hidden"}`}
                    style={{ width: isOutlineVisible ? sidebarWidth : 0 }}
                >
                    <div className="absolute inset-0 overflow-y-auto custom-scrollbar">
                        <div className="p-6 h-full">
                            <SeriesOutlineForm
                                outline={outline}
                                onChange={updateOutline}
                                isSaving={isOutlineSaving}
                                onClose={() => setIsOutlineVisible(false)}
                            />
                        </div>
                    </div>
                </div>

                {/* Drag Handle */}
                {isOutlineVisible && (
                    <div
                        className={`w-1 hover:w-1.5 cursor-col-resize bg-border hover:bg-primary/50 transition-colors z-20 -ml-0.5 relative flex flex-col justify-center items-center group`}
                        onMouseDown={startResizing}
                    >
                        <div className="h-8 w-1 rounded-full bg-border group-hover:bg-primary transition-colors" />
                    </div>
                )}

                {/* Right Panel: Content */}
                <div className="flex-1 overflow-y-auto bg-background p-6 custom-scrollbar min-w-[300px]">
                    {viewMode === "board" ? (
                        <div className="h-full">
                            <PlanningKanbanBoard
                                briefs={briefs}
                                arcs={arcs}
                                onAddBrief={(arcId) => addBrief({ arcId })}
                                onEditBrief={handleEditBrief}
                                onDeleteBrief={handleDeleteClick}
                                onCreateEpisode={handleCreateEpisode}
                                onExpandToStory={handleExpandToStory}
                                onReorder={handleReorder}
                            />
                        </div>
                    ) : (
                        <NovelWorkspace
                            seriesId={seriesId}
                            initialChapters={chapters}
                            initialArcs={arcs}
                            onEpisodesGenerated={refreshBriefs}
                            onChapterParsed={refreshOutline}
                        />
                    )}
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

            <StoryPreviewDialog
                isOpen={!!expandingBrief}
                onClose={handleCloseStoryPreview}
                briefTitle={expandingBrief?.title || undefined}
                episodeNumber={expandingBrief?.episodeNumber || 1}
                story={expandedStory || undefined}
                isLoading={isExpanding}
                onAccept={handleAcceptStory}
                onRegenerate={handleRegenerateStory}
            />

            {/* Mobile FAB */}
            <FloatingActionBar
                onAddBrief={() => addBrief()}
                onAutoSplit={() => setIsAutoSplitOpen(true)}
            />
        </div>
    );
}
