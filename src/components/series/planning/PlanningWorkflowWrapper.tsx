/**
 * Integration wrapper for the new PlanningWorkflow UI
 * This component bridges the new UI with existing data hooks
 */
"use client";

import { useMemo, useState } from 'react';
import { PlanningWorkflow } from './PlanningWorkflow';
import { NovelUploadDialog } from './NovelUploadDialog';
import { ParsedChapter, StoryArc, StoryKnowledgeBase } from '@/lib/ai/story/types';
import { useSeriesOutline } from '@/hooks/useSeriesOutline';
import { useNovelData } from '@/hooks/useNovelData';
import { usePlanningActions } from '@/hooks/usePlanningActions';
import { useEpisodeBriefs } from '@/hooks/useEpisodeBriefs';
import { useToast } from '@/components/ui/Toast';
import { Loader2 } from 'lucide-react';
import { EpisodeBrief } from '@/types/planning';

interface PlanningWorkflowWrapperProps {
    seriesId: string;
}

export function PlanningWorkflowWrapper({ seriesId }: PlanningWorkflowWrapperProps) {
    const { success, error: showError } = useToast();
    const [uploadDialogOpen, setUploadDialogOpen] = useState(false);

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
        // @ts-ignore - storyBible field may not be in TypeScript types yet
        const rawStoryBible = (outline as any)?.storyBible;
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
        parseFile,
        analyzeNovel,
        isAnalyzing,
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
    // IMPORTANT: This must be before any conditional returns to maintain hook order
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
            success('Arc 规划完成');
        } catch (error) {
            console.error('Arc planning failed:', error);
            showError('Arc 规划失败，请重试');
            throw error;
        }
    };

    const handlePlanEpisodesWrapper = async (arcId: string) => {
        try {
            await handlePlanEpisodes(arcId);
            success('分集规划完成');
        } catch (error) {
            console.error('Episode planning failed:', error);
            showError('分集规划失败，请重试');
            throw error;
        }
    };

    const handleEditBrief = async (brief: EpisodeBrief) => {
        // This would open an edit modal in a full implementation
        console.log('Edit brief:', brief);
    };

    const handleDeleteBrief = async (briefId: string) => {
        try {
            await deleteBrief(briefId);
            success('Brief 已删除');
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

    const handleBulkCreateEpisodes = async (briefIds: string[]) => {
        try {
            await Promise.all(briefIds.map(id => createEpisodeFromBrief(id)));
            success(`成功创建 ${briefIds.length} 个剧集`);
        } catch (error) {
            console.error('Bulk create failed:', error);
            showError('批量创建失败，请重试');
        }
    };

    return (
        <>
            <NovelUploadDialog
                open={uploadDialogOpen}
                onOpenChange={setUploadDialogOpen}
                isUploading={isAnalyzing}
                onFileUpload={handleFileUpload}
            />

            <PlanningWorkflow
                seriesId={seriesId}
                chapters={chapters}
                storyBible={storyBible || initialStoryBible}
                arcs={arcs}
                briefs={briefs}
                episodes={episodes}
                onUploadNovel={handleUploadNovel}
                onStartAnalysis={handleStartAnalysis}
                onPlanArcs={handlePlanArcsWrapper}
                onPlanEpisodes={handlePlanEpisodesWrapper}
                onEditBrief={handleEditBrief}
                onDeleteBrief={handleDeleteBrief}
                onCreateEpisode={handleCreateEpisode}
                onBulkCreateEpisodes={handleBulkCreateEpisodes}
            />
        </>
    );
}
