"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { NovelUploadDialog } from './NovelUploadDialog';
import { ParsedChapter, StoryArc, StoryKnowledgeBase } from '@/lib/ai/story/types';
import { useSeriesOutline } from '@/hooks/useSeriesOutline';
import { useNovelData } from '@/hooks/useNovelData';
import { usePlanningActions } from '@/hooks/usePlanningActions';
import { useEpisodeBriefs } from '@/hooks/useEpisodeBriefs';
import { useStoryGeneration } from "@/hooks/useStoryGeneration";
import { useSeriesWorkflowState } from "@/hooks/useSeriesWorkflowState";
import { useToast } from '@/components/ui/Toast';
import { Loader2 } from 'lucide-react';
import { EpisodeBrief } from '@/types/planning';
import { getLinkedEpisodeId, hasLinkedEpisode } from "@/lib/utils/episodeBriefLink";
import { SeriesView } from '../SeriesSidebar';
import type { SeriesWorkflowSnapshot, WorkflowSaveState } from "@/types/seriesWorkflow";
import type { StoryExpansionOptions } from "@/types/storyExpansion";

// Panels
import { SourceMaterialPanel } from "../novel/SourceMaterialPanel";
import { SeriesOutlinePanel } from "./SeriesOutlinePanel";
import { EpisodePlanningPanel } from "./EpisodePlanningPanel";
import { EpisodeListPanel } from "./EpisodeListPanel";
import { EditBriefDialog, type EditBriefDialogHandle } from "./EditBriefDialog";
import { ExpandStoryOptionsDialog } from "./ExpandStoryOptionsDialog";
import { StoryPreviewDialog } from "./StoryPreviewDialog";

interface SeriesProductionContainerProps {
    seriesId: string;
    view: SeriesView;
    onViewChange?: (view: SeriesView) => void;
    onWorkflowSnapshotChange?: (snapshot: SeriesWorkflowSnapshot) => void;
    onUnsavedActionsChange?: (actions: {
        hasUnsavedChanges: boolean;
        saveBeforeLeave?: () => Promise<boolean>;
        discardChanges?: () => void;
    }) => void;
}

export function SeriesProductionContainer({
    seriesId,
    view,
    onViewChange,
    onWorkflowSnapshotChange,
    onUnsavedActionsChange,
}: SeriesProductionContainerProps) {
    const { success, error: showError } = useToast();
    const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
    const [editingBrief, setEditingBrief] = useState<EpisodeBrief | null>(null);
    const [briefForExpandOptions, setBriefForExpandOptions] = useState<EpisodeBrief | null>(null);
    const [saveState, setSaveState] = useState<WorkflowSaveState>({ status: "idle" });
    const [isEditingBriefDirty, setIsEditingBriefDirty] = useState(false);
    const editBriefDialogRef = useRef<EditBriefDialogHandle>(null);

    // Fetch outline data
    const {
        outline,
        isLoading: isOutlineLoading,
        refreshOutline,
    } = useSeriesOutline({ seriesId });

    // Parse initial data from outline
    const initialArcs = useMemo<StoryArc[]>(() => {
        if (!outline?.parsedArcs) return [];
        try {
            const parsed = typeof outline.parsedArcs === 'string'
                ? JSON.parse(outline.parsedArcs)
                : outline.parsedArcs;
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            console.error('Failed to parse arcs', e);
            return [];
        }
    }, [outline?.parsedArcs]);

    const initialChapters = useMemo<ParsedChapter[]>(() => {
        if (!outline?.parsedChapters) return [];
        try {
            const parsed = typeof outline.parsedChapters === 'string'
                ? JSON.parse(outline.parsedChapters)
                : outline.parsedChapters;
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            console.error('Failed to parse chapters', e);
            return [];
        }
    }, [outline?.parsedChapters]);

    const initialStoryBible = useMemo<StoryKnowledgeBase | undefined>(() => {
        const rawStoryBible = (outline as { storyBible?: unknown } | null)?.storyBible;
        if (!rawStoryBible) return undefined;
        try {
            const parsed = typeof rawStoryBible === 'string'
                ? JSON.parse(rawStoryBible)
                : rawStoryBible;
            return parsed;
        } catch (e) {
            console.error('Failed to parse story bible', e);
            return undefined;
        }
    }, [outline]);

    // Novel data hook
    const {
        chapters,
        arcs,
        storyBible,
        isUploading,
        uploadStatus,
        parseFile,
        isAnalyzing,
        analysisStatus,
        analyzeNovel,
        clearNovel,
    } = useNovelData({
        seriesId,
        initialChapters,
        initialArcs,
        onChapterParsed: refreshOutline,
    });

    // Episode briefs hook
    const {
        briefs,
        isLoading: isBriefsLoading,
        addBrief,
        updateBrief,
        deleteBrief,
        createEpisodeFromBrief,
        expandBriefToStory,
        updateEpisodeStory,
        refreshBriefs,
    } = useEpisodeBriefs({ seriesId });

    // Planning actions hook
    const {
        handlePlanArcs,
        handlePlanEpisodes,
        isPlanningArcs,
        isPlanningEpisodes,
    } = usePlanningActions({
        seriesId,
        outline,
    });

    const workflowSnapshot = useSeriesWorkflowState({
        chaptersCount: chapters.length,
        arcsCount: arcs.length,
        briefs,
        isUploading,
        isAnalyzing,
        isPlanningArcs,
        isPlanningEpisodes,
        hasUnsavedChanges: isEditingBriefDirty,
        saveState,
    });

    const {
        expandingBrief,
        isExpanding,
        expandedStory,
        handleExpandToStory,
        handleAcceptStory,
        handleRegenerateStory,
        handleCloseStoryPreview,
    } = useStoryGeneration({
        createEpisodeFromBrief,
        expandBriefToStory,
        updateEpisodeStory,
        refreshBriefs,
    });

    useEffect(() => {
        onWorkflowSnapshotChange?.(workflowSnapshot);
    }, [onWorkflowSnapshotChange, workflowSnapshot]);

    useEffect(() => {
        onUnsavedActionsChange?.({
            hasUnsavedChanges: workflowSnapshot.hasUnsavedChanges,
            saveBeforeLeave: async () => {
                if (!editBriefDialogRef.current?.isDirty()) return true;
                setSaveState({
                    status: "saving",
                    message: "正在保存分集编辑内容...",
                    updatedAt: new Date().toISOString(),
                });
                const ok = await editBriefDialogRef.current.saveDraft();
                setSaveState({
                    status: ok ? "saved" : "error",
                    message: ok ? "分集编辑内容已保存" : "分集编辑保存失败，请重试",
                    updatedAt: new Date().toISOString(),
                });
                return ok;
            },
            discardChanges: () => {
                editBriefDialogRef.current?.discardDraft();
                setIsEditingBriefDirty(false);
                setSaveState({
                    status: "idle",
                    message: "已放弃未保存修改",
                    updatedAt: new Date().toISOString(),
                });
            },
        });
    }, [onUnsavedActionsChange, workflowSnapshot.hasUnsavedChanges]);

    // Get episodes from briefs that have been created
    const episodes = useMemo(() => {
        return briefs
            .filter((brief) => hasLinkedEpisode(brief))
            .map((brief) => ({
                id: getLinkedEpisodeId(brief)!,
                title: brief.title || '未命名剧集',
                seriesId,
                status: brief.linkedEpisode?.status || 'draft',
                createdAt: brief.createdAt || new Date().toISOString(),
            }));
    }, [briefs, seriesId]);

    // Handlers
    const handleUploadNovel = () => {
        setUploadDialogOpen(true);
    };

    const handleFileUpload = async (file: File) => {
        setSaveState({ status: "saving", message: "正在上传并解析原著文件...", updatedAt: new Date().toISOString() });
        try {
            await parseFile(file);
            await refreshOutline();
            success('小说文件上传成功');
            setSaveState({ status: "saved", message: "原著内容已更新", updatedAt: new Date().toISOString() });
            setUploadDialogOpen(false);
        } catch (error) {
            console.error('Upload failed:', error);
            showError('文件上传失败，请重试');
            setSaveState({ status: "error", message: "原著文件上传失败", updatedAt: new Date().toISOString() });
        }
    };

    const handleStartAnalysis = async () => {
        setSaveState({ status: "saving", message: "正在进行深度分析...", updatedAt: new Date().toISOString() });
        try {
            await analyzeNovel();
            await refreshOutline();
            success('深度分析完成');
            setSaveState({ status: "saved", message: "深度分析已完成", updatedAt: new Date().toISOString() });
        } catch (error) {
            console.error('Analysis failed:', error);
            showError('深度分析失败，请重试');
            setSaveState({ status: "error", message: "深度分析失败", updatedAt: new Date().toISOString() });
            throw error;
        }
    };

    const handlePlanArcsWrapper = async () => {
        setSaveState({ status: "saving", message: "正在规划剧情篇章...", updatedAt: new Date().toISOString() });
        try {
            await handlePlanArcs();
            await refreshOutline();
            success('篇章规划完成');
            setSaveState({ status: "saved", message: "剧情篇章规划完成", updatedAt: new Date().toISOString() });
        } catch (error) {
            console.error('Arc planning failed:', error);
            showError('篇章规划失败，请重试');
            setSaveState({ status: "error", message: "篇章规划失败", updatedAt: new Date().toISOString() });
            throw error;
        }
    };

    const handlePlanEpisodesWrapper = async (arcId: string) => {
        setSaveState({ status: "saving", message: "正在规划分集...", updatedAt: new Date().toISOString() });
        try {
            await handlePlanEpisodes(arcId);
            success('分集规划完成');
            setSaveState({ status: "saved", message: "分集规划已更新", updatedAt: new Date().toISOString() });
            if (onViewChange) onViewChange("planning");
        } catch (error) {
            console.error('Episode planning failed:', error);
            const message = error instanceof Error ? error.message : "分集规划失败，请稍后重试";
            setSaveState({ status: "error", message, updatedAt: new Date().toISOString() });
            throw error;
        }
    };

    const handleEditBrief = (brief: EpisodeBrief) => {
        setEditingBrief(brief);
    };

    const handleSaveBrief = async (id: string, data: Partial<EpisodeBrief>) => {
        setSaveState({ status: "saving", message: "正在保存分集修改...", updatedAt: new Date().toISOString() });
        try {
            await updateBrief(id, data);
            setSaveState({ status: "saved", message: "分集修改已保存", updatedAt: new Date().toISOString() });
            // Dialog closes automatically via onOpenChange when editingBrief is cleared or onSave logic completes
        } catch (error) {
            console.error('Update failed:', error);
            showError('更新失败，请重试');
            setSaveState({ status: "error", message: "分集保存失败", updatedAt: new Date().toISOString() });
            throw error;
        }
    };

    const handleDeleteBrief = async (briefId: string) => {
        setSaveState({ status: "saving", message: "正在删除分集概要...", updatedAt: new Date().toISOString() });
        try {
            await deleteBrief(briefId);
            success('分集概要已删除');
            setSaveState({ status: "saved", message: "分集概要已删除", updatedAt: new Date().toISOString() });
        } catch (error) {
            console.error('Delete failed:', error);
            showError('删除失败，请重试');
            setSaveState({ status: "error", message: "分集概要删除失败", updatedAt: new Date().toISOString() });
        }
    };

    const handleCreateEpisode = async (brief: EpisodeBrief) => {
        setSaveState({ status: "saving", message: "正在从分集创建剧集...", updatedAt: new Date().toISOString() });
        try {
            await createEpisodeFromBrief(brief.id);
            success(`剧集 "${brief.title}" 已创建`);
            setSaveState({ status: "saved", message: `已创建剧集：${brief.title || "未命名剧集"}`, updatedAt: new Date().toISOString() });
        } catch (error) {
            console.error('Create episode failed:', error);
            showError('创建剧集失败，请重试');
            setSaveState({ status: "error", message: "创建剧集失败", updatedAt: new Date().toISOString() });
        }
    };

    const handleAddBrief = async () => {
        setSaveState({ status: "saving", message: "正在添加分集...", updatedAt: new Date().toISOString() });
        const created = await addBrief();
        if (created) {
            success('已添加新分集');
            setSaveState({ status: "saved", message: "已添加新分集", updatedAt: new Date().toISOString() });
        } else {
            setSaveState({ status: "error", message: "新增分集失败", updatedAt: new Date().toISOString() });
        }
    };

    const handleExpandOptionsConfirm = async (options: StoryExpansionOptions) => {
        const targetBrief = briefForExpandOptions;
        if (!targetBrief) return;
        setBriefForExpandOptions(null);
        await handleExpandToStory(targetBrief, options);
    };

    const handleBulkCreateEpisodes = async (briefIds: string[]) => {
        setSaveState({ status: "saving", message: `正在批量创建 ${briefIds.length} 个剧集...`, updatedAt: new Date().toISOString() });
        try {
            await Promise.all(briefIds.map(id => createEpisodeFromBrief(id)));
            success(`成功创建 ${briefIds.length} 个剧集`);
            setSaveState({ status: "saved", message: `已批量创建 ${briefIds.length} 个剧集`, updatedAt: new Date().toISOString() });
            if (onViewChange) onViewChange("production");
        } catch (error) {
            console.error('Bulk create failed:', error);
            showError('批量创建失败，请重试');
            setSaveState({ status: "error", message: "批量创建剧集失败", updatedAt: new Date().toISOString() });
        }
    };

    // Show loading state
    if (isOutlineLoading) {
        return (
            <div className="h-full w-full flex items-center justify-center">
                <div className="flex flex-col items-center gap-4">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="text-muted-foreground">正在加载规划数据...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col">
            <NovelUploadDialog
                open={uploadDialogOpen}
                onOpenChange={setUploadDialogOpen}
                isUploading={isAnalyzing}
                onFileUpload={handleFileUpload}
            />

            <div className="flex-1 overflow-y-auto">
                <div className="h-full">
                    {view === "source" && (
                        <SourceMaterialPanel
                            seriesId={seriesId}
                            chapters={chapters}
                            isUploading={isUploading}
                            uploadStatus={uploadStatus}
                            onFileUpload={handleFileUpload}
                            storyBible={storyBible || initialStoryBible}
                            isAnalyzing={isAnalyzing}
                            analysisStatus={analysisStatus}
                            onAnalyze={handleStartAnalysis}
                            onViewStoryBible={() => onViewChange?.("blueprint")}
                            onClear={clearNovel}
                            className="h-full p-6"
                        />
                    )}

                    {view === "blueprint" && (
                        <SeriesOutlinePanel
                            seriesId={seriesId}
                            storyBible={storyBible || initialStoryBible}
                            arcs={arcs}
                            onPlanArcs={handlePlanArcsWrapper}
                            isPlanningArcs={isPlanningArcs}
                        />
                    )}

                    {view === "planning" && (
                        <>
                            <EpisodePlanningPanel
                                seriesId={seriesId}
                                arcs={arcs}
                                briefs={briefs}
                                isPlanningEpisodes={isPlanningEpisodes}
                                onPlanEpisodes={handlePlanEpisodesWrapper}
                                onEditBrief={handleEditBrief}
                                onDeleteBrief={handleDeleteBrief}
                                onCreateEpisode={handleCreateEpisode}
                                onExpandToStory={setBriefForExpandOptions}
                                onBulkCreate={handleBulkCreateEpisodes}
                                onAddBrief={handleAddBrief}
                                onGoToProduction={() => onViewChange?.("production")}
                                canGoToProduction={workflowSnapshot.canEnter("production")}
                                goToProductionBlockedReason={workflowSnapshot.blockedReason("production")}
                            />
                            <EditBriefDialog
                                ref={editBriefDialogRef}
                                brief={editingBrief}
                                open={!!editingBrief}
                                onOpenChange={(open) => !open && setEditingBrief(null)}
                                onSave={handleSaveBrief}
                                onDirtyChange={setIsEditingBriefDirty}
                            />
                            <ExpandStoryOptionsDialog
                                open={!!briefForExpandOptions}
                                briefTitle={briefForExpandOptions?.title || undefined}
                                episodeNumber={briefForExpandOptions?.episodeNumber || 1}
                                isSubmitting={isExpanding}
                                onCancel={() => setBriefForExpandOptions(null)}
                                onConfirm={handleExpandOptionsConfirm}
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
                        </>
                    )}

                    {view === "production" && (
                        <EpisodeListPanel
                            episodes={episodes}
                            briefs={briefs}
                            onViewEpisode={(episodeId) => {
                                console.log('View episode:', episodeId);
                                window.open(`/episodes/${episodeId}`, '_blank');
                            }}
                            onBackToPlanning={() => onViewChange && onViewChange("planning")}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}
