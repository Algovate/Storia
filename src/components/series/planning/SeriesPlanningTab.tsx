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
                                    <SeriesOutlinePanel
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
