import { useState, useEffect } from "react";
import type { ScriptDetailLevel } from "@/types/script";

const STORAGE_PREFIX = "storia:script-detail-level";

export function useScriptDetailLevel(
    episodeId: string | undefined | null,
    defaultLevel: ScriptDetailLevel = "medium"
) {
    const [detailLevel, setDetailLevel] = useState<ScriptDetailLevel>(defaultLevel);

    useEffect(() => {
        if (!episodeId || typeof window === "undefined") return;
        const key = `${STORAGE_PREFIX}:${episodeId}`;
        const stored = window.localStorage.getItem(key);
        if (stored === "low" || stored === "medium" || stored === "high") {
            setDetailLevel(stored);
        }
    }, [episodeId]);

    useEffect(() => {
        if (!episodeId || typeof window === "undefined") return;
        const key = `${STORAGE_PREFIX}:${episodeId}`;
        window.localStorage.setItem(key, detailLevel);
    }, [episodeId, detailLevel]);

    return { detailLevel, setDetailLevel };
}
