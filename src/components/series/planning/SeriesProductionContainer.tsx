"use client";

import { useMemo, useState } from 'react';
import { NovelUploadDialog } from './NovelUploadDialog';
import { ParsedChapter, StoryArc, StoryKnowledgeBase } from '@/lib/ai/story/types';
import { useSeriesOutline } from '@/hooks/useSeriesOutline';
import { useNovelData } from '@/hooks/useNovelData';
import { usePlanningActions } from '@/hooks/usePlanningActions';
import { useEpisodeBriefs } from '@/hooks/useEpisodeBriefs';
import { useToast } from '@/components/ui/Toast';
import { Loader2 } from 'lucide-react';
import { EpisodeBrief } from '@/types/planning';
import { SeriesView } from '../SeriesSidebar';

// Panels
import { SourceMaterialPanel } from "../novel/SourceMaterialPanel";
import { SeriesOutlinePanel } from "./SeriesOutlinePanel";
import { EpisodePlanningPanel } from "./EpisodePlanningPanel";
import { EpisodeListPanel } from "./EpisodeListPanel";
import { EditBriefDialog } from "./EditBriefDialog";

interface SeriesProductionContainerProps {
    seriesId: string;
    view: SeriesView;
    onViewChange?: (view: SeriesView) => void;
}

export function SeriesProductionContainer({ seriesId, view, onViewChange }: SeriesProductionContainerProps) {
    const { success, error: showError } = useToast();
    const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
    const [editingBrief, setEditingBrief] = useState<EpisodeBrief | null>(null);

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

    // Get episodes from briefs that have been created
    const episodes = useMemo(() => {
        return briefs
            .filter(brief => brief.episodeId)
            .map(brief => ({
                id: brief.episodeId!,
                title: brief.title || '未命名剧集',
                seriesId,
                status: 'draft', // TODO: Get actual status from episode data
                createdAt: brief.createdAt || new Date().toISOString(),
            }));
    }, [briefs, seriesId]);

    // Handlers
    const handleUploadNovel = () => {
        setUploadDialogOpen(true);
    };

    const handleFileUpload = async (file: File) => {
        try {
            await parseFile(file);
            await refreshOutline();
            success('小说文件上传成功');
            setUploadDialogOpen(false);
        } catch (error) {
            console.error('Upload failed:', error);
            showError('文件上传失败，请重试');
        }
    };

    const handleStartAnalysis = async () => {
        try {
            await analyzeNovel();
            await refreshOutline();
            success('深度分析完成');
        } catch (error) {
            console.error('Analysis failed:', error);
            showError('深度分析失败，请重试');
            throw error;
        }
    };

    const handlePlanArcsWrapper = async () => {
        try {
            await handlePlanArcs();
            await refreshOutline();
            success('篇章规划完成');
        } catch (error) {
            console.error('Arc planning failed:', error);
            showError('篇章规划失败，请重试');
            throw error;
        }
    };

    const handlePlanEpisodesWrapper = async (arcId: string) => {
        try {
            await handlePlanEpisodes(arcId);
            success('分集规划完成');
            if (onViewChange) onViewChange("planning");
        } catch (error) {
            console.error('Episode planning failed:', error);
            showError('分集规划失败，请重试');
            throw error;
        }
    };

    const handleEditBrief = (brief: EpisodeBrief) => {
        setEditingBrief(brief);
    };

    const handleSaveBrief = async (id: string, data: Partial<EpisodeBrief>) => {
        try {
            await updateBrief(id, data);
            // Dialog closes automatically via onOpenChange when editingBrief is cleared or onSave logic completes
        } catch (error) {
            console.error('Update failed:', error);
            showError('更新失败，请重试');
            throw error;
        }
    };

    const handleDeleteBrief = async (briefId: string) => {
        try {
            await deleteBrief(briefId);
            success('分集概要已删除');
        } catch (error) {
            console.error('Delete failed:', error);
            showError('删除失败，请重试');
        }
    };

    const handleCreateEpisode = async (brief: EpisodeBrief) => {
        try {
            await createEpisodeFromBrief(brief.id);
            success(`剧集 "${brief.title}" 已创建`);
        } catch (error) {
            console.error('Create episode failed:', error);
            showError('创建剧集失败，请重试');
        }
    };

    const handleAddBrief = async () => {
        const created = await addBrief();
        if (created) {
            success('已添加新分集');
        }
    };

    const handleBulkCreateEpisodes = async (briefIds: string[]) => {
        try {
            await Promise.all(briefIds.map(id => createEpisodeFromBrief(id)));
            success(`成功创建 ${briefIds.length} 个剧集`);
            if (onViewChange) onViewChange("production");
        } catch (error) {
            console.error('Bulk create failed:', error);
            showError('批量创建失败，请重试');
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
                        />
                    )}

                    {view === "planning" && (
                        <>
                            <EpisodePlanningPanel
                                seriesId={seriesId}
                                arcs={arcs}
                                briefs={briefs}
                                onPlanEpisodes={handlePlanEpisodesWrapper}
                                onEditBrief={handleEditBrief}
                                onDeleteBrief={handleDeleteBrief}
                                onCreateEpisode={handleCreateEpisode}
                                onBulkCreate={handleBulkCreateEpisodes}
                                onAddBrief={handleAddBrief}
                            />
                            <EditBriefDialog
                                brief={editingBrief}
                                open={!!editingBrief}
                                onOpenChange={(open) => !open && setEditingBrief(null)}
                                onSave={handleSaveBrief}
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
