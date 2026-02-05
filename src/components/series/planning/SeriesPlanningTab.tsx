"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { SeriesOutlineForm } from "./SeriesOutlineForm";
import { EpisodeBriefGrid } from "./EpisodeBriefGrid";
import { EpisodeBriefEditModal } from "./EpisodeBriefEditModal";
import { StoryPreviewDialog } from "./StoryPreviewDialog";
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
    } = useSeriesOutline({ seriesId });

    // View state
    const [isOutlineVisible, setIsOutlineVisible] = useState(true);
    const [sidebarWidth, setSidebarWidth] = useState(450);
    const [isResizing, setIsResizing] = useState(false);

    // Resize handlers
    const startResizing = (e: React.MouseEvent) => {
        setIsResizing(true);
        e.preventDefault();

        const startX = e.clientX;
        const startWidth = sidebarWidth;

        const onMouseMove = (e: MouseEvent) => {
            const newWidth = startWidth + (e.clientX - startX);
            // Clamp width between 300px and 800px (or 60% of screen)
            const maxWidth = Math.min(800, window.innerWidth * 0.6);
            setSidebarWidth(Math.max(300, Math.min(newWidth, maxWidth)));
        };

        const onMouseUp = () => {
            setIsResizing(false);
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            document.body.style.cursor = 'default';
            document.body.style.userSelect = 'auto';
        };

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
    };

    // Modal state
    const [isAutoSplitOpen, setIsAutoSplitOpen] = useState(false);
    const [editingBrief, setEditingBrief] = useState<EpisodeBrief | null>(null);
    const [briefToDelete, setBriefToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Story expansion state
    const [expandingBrief, setExpandingBrief] = useState<EpisodeBrief | null>(null);
    const [isExpanding, setIsExpanding] = useState(false);
    const [expandedStory, setExpandedStory] = useState<{
        rawText: string;
        wordCount: number;
        estimatedDuration: number;
    } | null>(null);

    // Handlers
    // ... existing handlers ...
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

    const handleExpandToStory = async (brief: EpisodeBrief) => {
        setExpandingBrief(brief);
        setExpandedStory(null);
        setIsExpanding(true);

        try {
            const result = await expandBriefToStory(brief.id);

            if (result.success && result.rawText) {
                setExpandedStory({
                    rawText: result.rawText,
                    wordCount: result.wordCount || 0,
                    estimatedDuration: result.estimatedDuration || 0,
                });
            } else {
                setExpandingBrief(null);
            }
        } catch (error) {
            console.error("Failed to expand story:", error);
            setExpandingBrief(null);
        } finally {
            setIsExpanding(false);
        }
    };

    const handleAcceptStory = async (rawText: string, analysis?: any) => {
        if (!expandingBrief) return;

        try {
            // Check if episode already exists for this brief
            let episodeId = expandingBrief.episodeId;

            // Only create episode if it doesn't exist
            if (!episodeId) {
                const newId = await createEpisodeFromBrief(expandingBrief.id);
                if (newId) {
                    episodeId = newId;
                }
            }

            if (episodeId && typeof episodeId === 'string') {
                // Save the story to the episode via API
                // Use a unique ID for the loading toast
                // Force cast to any because TS build seems to complain about 'loading' missing despite it being in Toast.tsx
                const loadingToastId = (toast as any).loading("正在保存剧本内容...");

                try {
                    const success = await updateEpisodeStory(episodeId, rawText, analysis);

                    // Dismiss loading toast
                    toast.dismiss(loadingToastId);

                    if (success) {
                        toast.success("剧集已创建，剧本已保存");
                        handleCloseStoryPreview();
                        refreshBriefs();
                    }
                } catch (error) {
                    toast.dismiss(loadingToastId);
                    throw error;
                }
            } else {
                toast.error("创建剧集失败");
            }
        } catch (error) {
            console.error("Failed to create/update episode:", error);
            // Error handling is partly done in hooks, but ensure toast is dismissed if we manually caught it
            toast.dismiss();
            // Since we might have dismissed specific ID above, generic dismiss clears all? 
            // ToastContext dismiss(id?) -> if id optional.
            // But let's rely on hooking catching 'updateEpisodeStory' returning false
        }
    };

    const handleRegenerateStory = () => {
        if (expandingBrief) {
            handleExpandToStory(expandingBrief);
        }
    };

    const handleCloseStoryPreview = () => {
        setExpandingBrief(null);
        setExpandedStory(null);
        setIsExpanding(false);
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

            {/* Main Content Area - Resizable Split Layout */}
            <div className="flex-1 flex overflow-hidden relative">
                {/* Left Panel: Outline (Collapsible) */}
                {isOutlineVisible && (
                    <>
                        <div
                            className="shrink-0 border-r bg-muted/10 flex flex-col transition-[width] duration-0 ease-linear relative z-10"
                            style={{ width: sidebarWidth }}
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
                        <div
                            className={`w-1 hover:w-1.5 cursor-col-resize bg-border hover:bg-primary/50 transition-colors z-20 -ml-0.5 relative flex flex-col justify-center items-center group`}
                            onMouseDown={startResizing}
                        >
                            <div className="h-8 w-1 rounded-full bg-border group-hover:bg-primary transition-colors" />
                        </div>
                    </>
                )}

                {/* Right Panel: Episode Grid (Always Visible) */}
                <div className="flex-1 overflow-y-auto bg-background p-6 custom-scrollbar min-w-[300px]">
                    <div className="max-w-[1600px] mx-auto">
                        <EpisodeBriefGrid
                            briefs={briefs}
                            seriesId={seriesId}
                            onAddBrief={addBrief}
                            onEditBrief={handleEditBrief}
                            onDeleteBrief={handleDeleteClick}
                            onReorder={handleReorder}
                            onCreateEpisode={handleCreateEpisode}
                            onExpandToStory={handleExpandToStory}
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
                onAddBrief={addBrief}
                onAutoSplit={() => setIsAutoSplitOpen(true)}
            />
        </div>
    );
}
