import { useMemo } from "react";
import { useActiveModels } from "./useActiveModels";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";

/**
 * Hook to get video model capabilities for a specific model
 * Returns null if model is not provided or not found
 */
export function useVideoModelCapabilities(videoModel: string | null | undefined): VideoModelCapabilities | null {
    const { models: videoModels } = useActiveModels("video", { withCapabilities: true });

    return useMemo(() => {
        if (!videoModel) return null;

        const model = videoModels.find(m => m.id === videoModel);
        if (!model?.detailedCapabilities) return null;

        // Type assertion - API returns capabilities matching VideoModelCapabilities structure
        // Use 'unknown' first for safer type conversion
        return model.detailedCapabilities as unknown as VideoModelCapabilities;
    }, [videoModel, videoModels]);
}
