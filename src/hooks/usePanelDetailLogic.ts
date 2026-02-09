"use client";

import { useMemo } from "react";
import type { Panel, SoundDesignSpec } from "@/types/episode";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "@/lib/audio/soundDesign";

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
    // Parse sound design spec
    const soundDesignSpec = useMemo(() => {
        return parseSoundDesignSpec(
            typeof panel.soundDesignSpec === 'string' ? panel.soundDesignSpec : null
        ) || {};
    }, [panel.soundDesignSpec]);

    // Handlers
    const handleSoundDesignChange = (spec: SoundDesignSpec) => {
        const serialized = serializeSoundDesignSpec(spec);
        onPanelChange("soundDesignSpec", serialized || "");
    };

    return {
        soundDesignSpec,
        handleSoundDesignChange,
    };
}
