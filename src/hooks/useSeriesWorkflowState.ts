import { useCallback, useMemo } from "react";
import type { EpisodeBrief } from "@/types/planning";
import type { WorkflowSaveState, WorkflowStepState, WorkflowStepView } from "@/types/seriesWorkflow";

interface WorkflowInputs {
    chaptersCount: number;
    arcsCount: number;
    briefs: EpisodeBrief[];
    isUploading: boolean;
    isAnalyzing: boolean;
    isPlanningArcs: boolean;
    isPlanningEpisodes: boolean;
    hasUnsavedChanges: boolean;
    saveState: WorkflowSaveState;
}

interface WorkflowStateResult {
    stepStates: Record<WorkflowStepView, WorkflowStepState>;
    canEnter: (view: WorkflowStepView) => boolean;
    blockedReason: (view: WorkflowStepView) => string | undefined;
    saveState: WorkflowSaveState;
    hasUnsavedChanges: boolean;
}

export function useSeriesWorkflowState(inputs: WorkflowInputs): WorkflowStateResult {
    const {
        chaptersCount,
        arcsCount,
        briefs,
        isUploading,
        isAnalyzing,
        isPlanningArcs,
        isPlanningEpisodes,
        hasUnsavedChanges,
        saveState,
    } = inputs;

    const createdEpisodesCount = briefs.filter((brief) => Boolean(brief.episodeId)).length;
    const pendingBriefsCount = Math.max(briefs.length - createdEpisodesCount, 0);

    const stepStates = useMemo<Record<WorkflowStepView, WorkflowStepState>>(() => {
        const sourceStatus = isUploading || isAnalyzing
            ? "in_progress"
            : chaptersCount > 0
                ? "completed"
                : "not_started";
        const sourceSummary = chaptersCount > 0 ? `已解析 ${chaptersCount} 章` : "请先上传并解析原著内容";

        const blueprintStatus = isPlanningArcs
            ? "in_progress"
            : arcsCount > 0
                ? "completed"
                : chaptersCount > 0
                    ? "needs_attention"
                    : "not_started";
        const blueprintBlockedReason = chaptersCount === 0 ? "请先在“原著内容”完成上传与章节解析" : undefined;
        const blueprintSummary = arcsCount > 0 ? `已生成 ${arcsCount} 个篇章` : "待生成剧情篇章";

        const planningStatus = isPlanningEpisodes
            ? "in_progress"
            : briefs.length > 0
                ? "completed"
                : arcsCount > 0
                    ? "needs_attention"
                    : "not_started";
        const planningBlockedReason = arcsCount === 0 ? "请先在“剧本大纲”完成篇章规划" : undefined;
        const planningSummary = briefs.length > 0 ? `已规划 ${briefs.length} 集` : "待生成分集规划";

        const productionStatus = createdEpisodesCount > 0
            ? pendingBriefsCount > 0
                ? "in_progress"
                : "completed"
            : briefs.length > 0
                ? "needs_attention"
                : "not_started";
        const productionBlockedReason = briefs.length === 0
            ? "请先在“分集策划”生成分集"
            : createdEpisodesCount === 0
                ? "请先从分集规划创建至少 1 个剧集"
                : undefined;
        const productionSummary = createdEpisodesCount > 0
            ? `已创建 ${createdEpisodesCount} 集，待制作 ${pendingBriefsCount} 集`
            : "待创建剧集";

        return {
            source: {
                view: "source",
                title: "原著内容",
                status: sourceStatus,
                summary: sourceSummary,
            },
            blueprint: {
                view: "blueprint",
                title: "剧本大纲",
                status: blueprintStatus,
                blockedReason: blueprintBlockedReason,
                summary: blueprintSummary,
            },
            planning: {
                view: "planning",
                title: "分集策划",
                status: planningStatus,
                blockedReason: planningBlockedReason,
                summary: planningSummary,
            },
            production: {
                view: "production",
                title: "剧集制作",
                status: productionStatus,
                blockedReason: productionBlockedReason,
                summary: productionSummary,
            },
        };
    }, [
        arcsCount,
        briefs.length,
        chaptersCount,
        createdEpisodesCount,
        isAnalyzing,
        isPlanningArcs,
        isPlanningEpisodes,
        isUploading,
        pendingBriefsCount,
    ]);

    const canEnter = useCallback(
        (view: WorkflowStepView): boolean => !stepStates[view].blockedReason,
        [stepStates]
    );
    const blockedReason = useCallback(
        (view: WorkflowStepView): string | undefined => stepStates[view].blockedReason,
        [stepStates]
    );

    return useMemo(
        () => ({
            stepStates,
            canEnter,
            blockedReason,
            saveState,
            hasUnsavedChanges,
        }),
        [blockedReason, canEnter, hasUnsavedChanges, saveState, stepStates]
    );
}
