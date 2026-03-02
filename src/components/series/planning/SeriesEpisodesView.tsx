"use client";

import { useState, useMemo } from "react";
import { Loader2 } from "lucide-react";
import { EpisodeBoardView } from "./board/EpisodeBoardView";
import { EpisodeListView } from "./list/EpisodeListView";
import { EpisodeBriefEditModal } from "./EpisodeBriefEditModal";
import { StoryPreviewDialog } from "./StoryPreviewDialog";
import { PlanningToolbar } from "./PlanningToolbar";
import { FloatingActionBar } from "./FloatingActionBar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ExpandStoryOptionsDialog } from "./ExpandStoryOptionsDialog";
import { useSeriesOutline } from "@/hooks/useSeriesOutline";
import { useEpisodeBriefs } from "@/hooks/useEpisodeBriefs";
import { ParsedChapter, StoryArc } from "@/lib/ai/story/types";
import type { EpisodeBrief } from "@/types/planning";
import type { StoryExpansionOptions } from "@/types/storyExpansion";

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
    void initialOutline;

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

    const initialChapters = useMemo<ParsedChapter[]>(() => {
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
        uploadStatus,
        parseFile,
        isAnalyzing,
        analysisStatus,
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

    // Modal state
    const [editingBrief, setEditingBrief] = useState<EpisodeBrief | null>(null);
    const [briefToDelete, setBriefToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [briefForExpandOptions, setBriefForExpandOptions] = useState<EpisodeBrief | null>(null);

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

    const {
        isPlanningArcs,
        handlePlanArcs
    } = usePlanningActions({
        seriesId,
        outline
    });

    // Handlers
    const handleEditBrief = (brief: EpisodeBrief) => {
        setEditingBrief(brief);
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

    const handleExpandOptionsConfirm = async (options: StoryExpansionOptions) => {
        const targetBrief = briefForExpandOptions;
        if (!targetBrief) return;
        setBriefForExpandOptions(null);
        await handleExpandToStory(targetBrief, options);
    };

    const handleBulkCreateEpisodes = async (briefIds: string[]) => {
        await Promise.all(briefIds.map(id => createEpisodeFromBrief(id)));
        refreshBriefs();
    };

    const handleBulkDelete = async (briefIds: string[]) => {
        await Promise.all(briefIds.map(id => deleteBrief(id)));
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
        } catch {
            // No-op; toast is handled in hook.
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

    // Sidebar Content
    const sidebar = (
        <PlanningContextSidebar
            seriesId={seriesId}
            chapters={chapters}
            arcs={arcs}
            storyBible={storyBible}
            isUploading={isUploading}
            uploadStatus={uploadStatus}
            onFileUpload={parseFile}
            isAnalyzing={isAnalyzing}
            analysisStatus={analysisStatus}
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
                    onExpandToStory={setBriefForExpandOptions}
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
                        onExpandToStory={setBriefForExpandOptions}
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
                brief={editingBrief}
                open={!!editingBrief}
                onClose={() => setEditingBrief(null)}
                onSave={handleSaveBrief}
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

            <ExpandStoryOptionsDialog
                open={!!briefForExpandOptions}
                briefTitle={briefForExpandOptions?.title || undefined}
                episodeNumber={briefForExpandOptions?.episodeNumber || 1}
                isSubmitting={isExpanding}
                onCancel={() => setBriefForExpandOptions(null)}
                onConfirm={handleExpandOptionsConfirm}
            />

            {/* Mobile FAB */}
            <FloatingActionBar
                onAddBrief={() => addBrief()}
            />
        </div>
    );
}
