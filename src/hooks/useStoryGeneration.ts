import { useState } from 'react';
import { useToast } from "@/components/ui/Toast";
import type { EpisodeBrief } from "@/types/planning";

interface UseStoryGenerationProps {
    createEpisodeFromBrief: (briefId: string) => Promise<string | null>;
    expandBriefToStory: (briefId: string) => Promise<{ success: boolean; rawText?: string; wordCount?: number; estimatedDuration?: number }>;
    updateEpisodeStory: (episodeId: string, rawText: string, analysis?: unknown) => Promise<boolean>;
    refreshBriefs: () => Promise<void>;
}

export function useStoryGeneration({
    createEpisodeFromBrief,
    expandBriefToStory,
    updateEpisodeStory,
    refreshBriefs
}: UseStoryGenerationProps) {
    const { showToast, dismiss, loading, success, error } = useToast();
    const [expandingBrief, setExpandingBrief] = useState<EpisodeBrief | null>(null);
    const [isExpanding, setIsExpanding] = useState(false);
    const [expandedStory, setExpandedStory] = useState<{
        rawText: string;
        wordCount: number;
        estimatedDuration: number;
    } | null>(null);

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
        } catch (err) {
            console.error("Failed to expand story:", err);
            setExpandingBrief(null);
        } finally {
            setIsExpanding(false);
        }
    };

    const handleAcceptStory = async (rawText: string, analysis?: unknown) => {
        if (!expandingBrief) return;

        try {
            let episodeId = expandingBrief.episodeId;

            if (!episodeId) {
                const newId = await createEpisodeFromBrief(expandingBrief.id);
                if (newId) {
                    episodeId = newId;
                }
            }

            if (episodeId && typeof episodeId === 'string') {
                const loadingToastId = loading("正在保存剧本内容...");
                try {
                    const isSuccess = await updateEpisodeStory(episodeId, rawText, analysis);
                    dismiss(loadingToastId);
                    if (isSuccess) {
                        success("剧集已创建，剧本已保存");
                        handleCloseStoryPreview();
                        refreshBriefs();
                    }
                } catch (err) {
                    dismiss(loadingToastId);
                    throw err;
                }
            } else {
                error("创建剧集失败");
            }
        } catch (err) {
            console.error("Failed to create/update episode:", err);
            dismiss();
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
