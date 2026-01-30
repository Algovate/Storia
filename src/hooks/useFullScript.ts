import { useState, useCallback } from "react";
import { apiGet } from "@/lib/utils/apiClient";
import { getUserFriendlyErrorMessage } from "@/lib/utils/errorMessages";

export interface FullScriptData {
    script: string;
    panelCount: number;
    sceneCount: number;
}

interface UseFullScriptOptions {
    episodeId: string;
    groupByScene?: boolean;
    includeSceneInfo?: boolean;
    includeCameraInfo?: boolean;
    includeDuration?: boolean;
    includeShotTimeline?: boolean;
}

export function useFullScript({
    episodeId,
    groupByScene = true,
    includeSceneInfo = true,
    includeCameraInfo = true,
    includeDuration = true,
    includeShotTimeline = false,
}: UseFullScriptOptions) {
    const [data, setData] = useState<FullScriptData | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchScript = useCallback(async () => {
        if (!episodeId) {
            setError("剧集ID不能为空");
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            const params = new URLSearchParams({
                groupByScene: String(groupByScene),
                includeSceneInfo: String(includeSceneInfo),
                includeCameraInfo: String(includeCameraInfo),
                includeDuration: String(includeDuration),
                includeShotTimeline: String(includeShotTimeline),
            });

            const result = await apiGet<FullScriptData>(
                `/api/episodes/${episodeId}/script/generate?${params.toString()}`
            );

            if (!result.success || !result.data) {
                throw new Error(result.error || "生成剧本失败");
            }

            setData(result.data);
            setError(null);
        } catch (err) {
            const errorMessage = getUserFriendlyErrorMessage(err, "生成剧本时发生错误");
            setError(errorMessage);
            console.error("[useFullScript] Failed to generate script:", err);
        } finally {
            setIsLoading(false);
        }
    }, [episodeId, groupByScene, includeSceneInfo, includeCameraInfo, includeDuration, includeShotTimeline]);

    const reset = useCallback(() => {
        setData(null);
        setError(null);
        setIsLoading(false);
    }, []);

    return {
        data,
        isLoading,
        error,
        fetchScript,
        reset,
    };
}
