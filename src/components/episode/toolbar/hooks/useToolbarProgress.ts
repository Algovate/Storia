import { useMemo } from "react";
import type { Panel, BatchProgress } from "@/types/episode";

interface UseToolbarProgressOptions {
    panels: Panel[];
    isGenerating: boolean;
    isBatchOperating: boolean;
    batchProgress: BatchProgress;
}

export function useToolbarProgress({
    panels,
    isGenerating,
    isBatchOperating,
    batchProgress,
}: UseToolbarProgressOptions) {
    const progress = useMemo(() => {
        if (isBatchOperating && batchProgress.total > 0) {
            return (batchProgress.current / batchProgress.total) * 100;
        }
        
        // Show progress based on generated and approved panels when generating individually
        if (isGenerating && panels.length > 0) {
            const generatedCount = panels.filter(p => p.imageUrl && p.status === "APPROVED").length;
            return (generatedCount / panels.length) * 100;
        }
        
        return 0;
    }, [isBatchOperating, batchProgress, isGenerating, panels]);

    return progress;
}
