"use client";

import { useState, useMemo } from "react";
import { Loader2 } from "lucide-react";
import { EpisodeBoardView } from "./board/EpisodeBoardView";
import { EpisodeListView } from "./list/EpisodeListView";
import { EpisodeBriefEditModal } from "./EpisodeBriefEditModal";
import { StoryPreviewDialog } from "./StoryPreviewDialog";
import { PlanningToolbar, PlanningViewMode } from "./PlanningToolbar";
import { FloatingActionBar } from "./FloatingActionBar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { useSeriesOutline } from "@/hooks/useSeriesOutline";
import { useEpisodeBriefs } from "@/hooks/useEpisodeBriefs";
import { StoryArc } from "@/lib/ai/story/types";
import type { EpisodeBrief } from "@/types/planning";

// New Components & Hooks
import { PlanningContextSidebar } from "./PlanningContextSidebar";
import { ResizableSplitLayout } from "@/components/ui/ResizableSplitLayout";
import { useResizableSidebar } from "@/hooks/useResizableSidebar";
import { useStoryGeneration } from "@/hooks/useStoryGeneration";
import { usePlanningActions } from "@/hooks/usePlanningActions";
import { useNovelData } from "@/hooks/useNovelData";
import { useViewModePreference } from "@/hooks/useViewModePreference";

interface SeriesEpisodesViewProps {
    seriesId: string;
    outline?: any; // Optional initial data
}

export function SeriesEpisodesView({ seriesId, outline: initialOutline }: SeriesEpisodesViewProps) {
    const { success, error } = useToast();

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

    // Computed state for Initial Data
    const initialArcs = useMemo<StoryArc[]>(() => {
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

    const initialChapters = useMemo<any[]>(() => {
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


    // Novel Data Hook (moved from NovelWorkspace)
    const {
        chapters,
        arcs,
        setArcs, // Key: We need to update arcs from sidebar
        isUploading,
        parseFile,
        isAnalyzing,
        analyzeNovel,
        storyBible,
        clearNovel
    } = useNovelData({
        seriesId,
        initialChapters,
        initialArcs,
        onChapterParsed: refreshOutline
    });


    // View state with persistence
    const [viewMode, setViewMode] = useViewModePreference(seriesId);
    const [isSidebarVisible, setIsSidebarVisible] = useState(true);

    // Sidebar Resize Logic
    const { sidebarWidth, startResizing } = useResizableSidebar(400);

    // Modal state - consolidated
    const [modalState, setModalState] = useState<{
        editingBrief: EpisodeBrief | null;
        briefToDelete: string | null;
        isDeleting: boolean;
    }>({
        editingBrief: null,
        briefToDelete: null,
        isDeleting: false
    });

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
        handlePlanArcs
    } = usePlanningActions({
        seriesId,
        outline,
        saveOutline
    });

    // Handlers
    const handleSaveOutline = async () => {
        const result = await saveOutline();
        if (result.success) {
            success("大纲已保存");
        } else if (result.message) {
            error(result.message);
        }
    };

    const handleEditBrief = (brief: EpisodeBrief) => {
        setModalState(prev => ({ ...prev, editingBrief: brief }));
    };

    const handleSaveBrief = async (id: string, data: Partial<EpisodeBrief>): Promise<boolean> => {
        return await updateBrief(id, data);
    };

    // handleBriefsGenerated removed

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

    const handleBulkCreateEpisodes = async (briefIds: string[]) => {
        await Promise.all(briefIds.map(id => createEpisodeFromBrief(id)));
        refreshBriefs();
    };

    const handleBulkDelete = async (briefIds: string[]) => {
        await Promise.all(briefIds.map(id => deleteBrief(id)));
    };

    const handleDeleteClick = (id: string) => {
        setModalState(prev => ({ ...prev, briefToDelete: id }));
    };

    const handleConfirmDelete = async () => {
        if (!modalState.briefToDelete) return;

        setModalState(prev => ({ ...prev, isDeleting: true }));
        try {
            await deleteBrief(modalState.briefToDelete);
            setModalState(prev => ({ ...prev, briefToDelete: null, isDeleting: false }));
        } catch {
            setModalState(prev => ({ ...prev, isDeleting: false }));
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

    // Sidebar Content
    const sidebar = (
        <PlanningContextSidebar
            seriesId={seriesId}
            chapters={chapters}
            arcs={arcs}
            storyBible={storyBible}
            isUploading={isUploading}
            onFileUpload={parseFile}
            isAnalyzing={isAnalyzing}
            onAnalyze={analyzeNovel}
            onClear={clearNovel}
            onArcsUpdated={setArcs}
            onEpisodesGenerated={refreshBriefs}
        />
    );

    // Main Content
    const mainContent = (
        <div className="h-full overflow-hidden">
            {viewMode === "board" ? (
                <EpisodeBoardView
                    briefs={briefs}
                    arcs={arcs}
                    onAddBrief={(arcId) => addBrief({ arcId })}
                    onEditBrief={handleEditBrief}
                    onDeleteBrief={handleDeleteClick}
                    onCreateEpisode={handleCreateEpisode}
                    onExpandToStory={handleExpandToStory}
                    onReorder={handleReorder}
                />
            ) : (
                <div className="h-full overflow-auto p-6">
                    <EpisodeListView
                        briefs={briefs}
                        arcs={arcs}
                        onEditBrief={handleEditBrief}
                        onDeleteBrief={handleDeleteClick}
                        onCreateEpisode={handleCreateEpisode}
                        onBulkCreateEpisodes={handleBulkCreateEpisodes}
                        onBulkDelete={handleBulkDelete}
                    />
                </div>
            )}
        </div>
    );

    return (
        <div className="flex flex-col h-[calc(100vh-140px)] -m-6 lg:-m-10">
            {/* Toolbar */}
            <PlanningToolbar
                onSave={handleSaveOutline}
                isSaving={isOutlineSaving || isPlanningArcs}
                onAddBrief={() => addBrief()}
                isSidebarVisible={isSidebarVisible}
                onToggleSidebar={() => setIsSidebarVisible(!isSidebarVisible)}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
            />

            {/* Main Content Area - Resizable Split Layout */}
            <ResizableSplitLayout
                sidebar={sidebar}
                content={mainContent}
                sidebarWidth={sidebarWidth}
                isSidebarVisible={isSidebarVisible}
                onResizeStart={startResizing}
            />

            {/* Modals */}
            <EpisodeBriefEditModal
                brief={modalState.editingBrief}
                open={!!modalState.editingBrief}
                onClose={() => setModalState(prev => ({ ...prev, editingBrief: null }))}
                onSave={handleSaveBrief}
            />



            <ConfirmDialog
                open={!!modalState.briefToDelete}
                onClose={() => setModalState(prev => ({ ...prev, briefToDelete: null }))}
                onConfirm={handleConfirmDelete}
                title="删除分集规划"
                message="确定要删除这个分集规划吗？此操作无法撤销。"
                confirmText="删除"
                variant="destructive"
                isLoading={modalState.isDeleting}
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
            />
        </div>
    );
}
