import { useState } from 'react';
import { useToast } from "@/components/ui/Toast";
import type { EpisodeBrief } from "@/types/planning";
import type { StoryExpansionOptions, StoryExpansionResult, StoryExpansionResultPayload } from "@/types/storyExpansion";

interface UseStoryGenerationProps {
    createEpisodeFromBrief: (briefId: string) => Promise<string | null>;
    expandBriefToStory: (briefId: string, options?: StoryExpansionOptions) => Promise<StoryExpansionResult>;
    updateEpisodeStory: (episodeId: string, rawText: string, analysis?: unknown) => Promise<boolean>;
    refreshBriefs: () => Promise<void>;
}

export function useStoryGeneration({
    createEpisodeFromBrief,
    expandBriefToStory,
    updateEpisodeStory,
    refreshBriefs
}: UseStoryGenerationProps) {
    const { dismiss, loading, success, error } = useToast();
    const [expandingBrief, setExpandingBrief] = useState<EpisodeBrief | null>(null);
    const [isExpanding, setIsExpanding] = useState(false);
    const [expandedStory, setExpandedStory] = useState<StoryExpansionResultPayload | null>(null);
    const [lastExpandOptions, setLastExpandOptions] = useState<StoryExpansionOptions | undefined>();

    const handleExpandToStory = async (brief: EpisodeBrief, options?: StoryExpansionOptions) => {
        setExpandingBrief(brief);
        setExpandedStory(null);
        setIsExpanding(true);
        setLastExpandOptions(options);

        try {
            const result = await expandBriefToStory(brief.id, options);

            if (result.success && result.rawText) {
                setExpandedStory({
                    rawText: result.rawText,
                    wordCount: result.wordCount || 0,
                    estimatedDuration: result.estimatedDuration || 0,
                    usedContext: result.usedContext,
                    analysis: result.analysis,
                });
            } else {
                setExpandingBrief(null);
            }
        } catch (err) {
            console.error("Failed to expand story:", err);
            setExpandingBrief(null);
        } finally {
            setIsExpanding(false);
        }
    };

    const handleAcceptStory = async (rawText: string, analysis?: unknown) => {
        if (!expandingBrief) return;
        let loadingToastId: string | null = null;

        try {
            let episodeId = expandingBrief.episodeId;

            if (!episodeId) {
                const newId = await createEpisodeFromBrief(expandingBrief.id);
                if (newId) {
                    episodeId = newId;
                }
            }

            if (episodeId && typeof episodeId === 'string') {
                loadingToastId = loading("正在保存剧本内容...");
                try {
                    const isSuccess = await updateEpisodeStory(episodeId, rawText, analysis);
                    dismiss(loadingToastId ?? undefined);
                    loadingToastId = null;
                    if (isSuccess) {
                        success("剧集已创建，剧本已保存");
                        handleCloseStoryPreview();
                        refreshBriefs();
                    } else {
                        error("保存剧本失败，请重试");
                    }
                } catch (err) {
                    dismiss(loadingToastId ?? undefined);
                    loadingToastId = null;
                    throw err;
                }
            } else {
                error("创建剧集失败");
            }
        } catch (err) {
            console.error("Failed to create/update episode:", err);
            if (loadingToastId) {
                dismiss(loadingToastId);
            }
            error("保存剧本失败，请重试");
        }
    };

    const handleRegenerateStory = () => {
        if (expandingBrief) {
            handleExpandToStory(expandingBrief, lastExpandOptions);
        }
    };

    const handleCloseStoryPreview = () => {
        setExpandingBrief(null);
        setExpandedStory(null);
        setIsExpanding(false);
    };

    return {
        expandingBrief,
        isExpanding,
        expandedStory,
        handleExpandToStory,
        handleAcceptStory,
        handleRegenerateStory,
        handleCloseStoryPreview
    };
}
