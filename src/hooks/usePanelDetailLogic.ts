"use client";

import { useMemo } from "react";
import type { Panel, SoundDesignSpec } from "@/types/episode";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "@/lib/audio/soundDesign";
import { normalizePanelKeyframes, parsePanelKeyframes } from "@/lib/panels/keyframes";
import { useAIOrchestration } from "@/hooks/useAIOrchestration";
import { bindTracksToPanel } from "@/lib/audio/trackFactory";

interface UsePanelDetailLogicProps {
    panel: Panel;
    videoConfig?: {
        duration: number;
    };
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
}

export function usePanelDetailLogic({
    panel,
    videoConfig,
    onPanelChange,
}: UsePanelDetailLogicProps) {
    const { orchestrate, isLoading: isAIPlanLoading } = useAIOrchestration(panel.episodeId || "");

    // Parse sound design spec
    const soundDesignSpec = useMemo(() => {
        return parseSoundDesignSpec(
            typeof panel.soundDesignSpec === 'string' ? panel.soundDesignSpec : null
        ) || {};
    }, [panel.soundDesignSpec]);

    // Parse keyframes
    const keyframes = useMemo(() => {
        return normalizePanelKeyframes(parsePanelKeyframes(panel.keyframes), videoConfig?.duration || 10);
    }, [panel.keyframes, videoConfig?.duration]);

    // Handlers
    const handleSoundDesignChange = (spec: SoundDesignSpec) => {
        const serialized = serializeSoundDesignSpec(spec);
        onPanelChange("soundDesignSpec", serialized || "");
    };

    const handleAIPlan = async () => {
        const result = await orchestrate({
            panelId: panel.id,

            dialogue: panel.dialogue ?? null
        });

        if (result.success && result.tracks) {
            handleSoundDesignChange({
                ...soundDesignSpec,
                speechTracks: bindTracksToPanel(result.tracks, panel.id),
            });
        }
    };

    return {
        soundDesignSpec,
        keyframes,
        isAIPlanLoading,
        handleSoundDesignChange,
        handleAIPlan,
    };
}
