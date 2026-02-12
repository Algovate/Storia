import { useMemo } from "react";
import type { Panel } from "@/types/episode";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";
import { parsePanelKeyframes } from "@/lib/panels/keyframes";

interface UseEndFrameDataProps {
    panel: Panel;
    modelCapabilities?: VideoModelCapabilities | null;
}

export function useEndFrameData({
    panel,
    modelCapabilities,
}: UseEndFrameDataProps) {
    // Extract model capabilities
    const supportsEndFrame = modelCapabilities?.supportsEndFrame ?? true;

    // Find end frame from keyframes
    const endFrameUrl = useMemo(() => {
        if (!panel.keyframes) return null;
        try {
            const keyframes = parsePanelKeyframes(panel.keyframes);
            if (keyframes.length === 0) return null;

            const endFrameCandidate = keyframes.find(kf => kf.timeRatio >= 1.0)
                || keyframes[keyframes.length - 1];

            return endFrameCandidate?.imageUrl || null;
        } catch {
            return null;
        }
    }, [panel.keyframes]);

    return {
        endFrameUrl,
        supportsEndFrame
    };
}
