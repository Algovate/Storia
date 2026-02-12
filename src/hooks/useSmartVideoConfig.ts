import { useState, useMemo, useCallback } from "react";
import type { Panel, SoundDesignSpec } from "@/types/episode";


import { useToast } from "@/components/ui";
import { apiPost } from "@/lib/utils/apiClient";

export interface VideoDirectorConfig {
    panelId: string;
    duration: number;
    cameraMotion: string;
    cameraAngle?: string | null;
    transitionType: string;
    rhythmTag?: string | null;
    timelineConfig?: {
        timelineStart?: number;
        subtitleInTime?: number;
        subtitleOutTime?: number;
    };
    voiceConfig?: {
        voiceId: string;
        timbre?: 'light' | 'thick';
        speed?: 'slow' | 'normal' | 'fast';
        emotionVariation?: boolean;
        speechHabits?: string;
    };
    narration?: {
        voiceConfig?: {
            voiceId: string;
            timbre?: 'light' | 'thick';
            speed?: 'slow' | 'normal' | 'fast';
            emotionVariation?: boolean;
            speechHabits?: string;
        };
        emotionOverride?: string;
        volume?: number;
    };
    volumeBalance?: {
        voiceVolume: number;
        bgmVolume: number;

    };
    bgmMood: string;
    soundDesign?: SoundDesignSpec;
    bgmNarrationAdjustment?: {
        volumeReduction?: number;
        fadeOutBeforeNarration?: boolean;
        fadeInAfterNarration?: boolean;
    };
    reasoning: string;
}

export interface SmartVideoConfigStats {
    changedCount: number;
    changedIds: Set<string>;
    currentTotalDuration: number;
    recommendedTotalDuration: number;
}

interface UseSmartVideoConfigOptions {
    panels: Panel[];
    configs: VideoDirectorConfig[];

    episodeId?: string;
}

export function useSmartVideoConfig({
    panels,
    configs,

    episodeId,
}: UseSmartVideoConfigOptions) {
    const toast = useToast();

    // Selection state
    const [selectedPanelIds, setSelectedPanelIds] = useState<Set<string>>(
        () => new Set(configs.map(c => c.panelId))
    );
    const [filterMode, setFilterMode] = useState<"all" | "changes">("all");
    // Computed values
    const panelMap = useMemo(() => new Map(panels.map(p => [p.id, p])), [panels]);

    const stats = useMemo((): SmartVideoConfigStats => {
        let changedCount = 0;
        const changedIds = new Set<string>();
        let currentTotalDuration = 0;
        let recommendedTotalDuration = 0;

        configs.forEach(config => {
            const panel = panelMap.get(config.panelId);
            if (!panel) return;

            const currentConfig = {
                duration: panel.targetVideoDuration || panel.videoDuration || 10,
                cameraMotion: panel.cameraMotion || "static",
                transitionType: panel.transitionType || "cut",
            };
            currentTotalDuration += currentConfig.duration;
            recommendedTotalDuration += config.duration;

            const hasChanges = Math.abs(currentConfig.duration - config.duration) > 0.5 ||
                currentConfig.cameraMotion !== config.cameraMotion ||
                currentConfig.transitionType !== config.transitionType;

            if (hasChanges) {
                changedCount++;
                changedIds.add(config.panelId);
            }
        });

        return { changedCount, changedIds, currentTotalDuration, recommendedTotalDuration };
    }, [configs, panelMap]);

    const filteredConfigs = useMemo(() => {
        if (filterMode === "changes") {
            return configs.filter(c => stats.changedIds.has(c.panelId));
        }
        return configs;
    }, [configs, filterMode, stats]);

    // Handlers
    const handleTogglePanel = useCallback((panelId: string) => {
        setSelectedPanelIds(prev => {
            const next = new Set(prev);
            if (next.has(panelId)) {
                next.delete(panelId);
            } else {
                next.add(panelId);
            }
            return next;
        });
    }, []);

    const handleSelectAll = useCallback(() => {
        setSelectedPanelIds(new Set(configs.map(c => c.panelId)));
    }, [configs]);

    const handleSelectChanges = useCallback(() => {
        setSelectedPanelIds(new Set(stats.changedIds));
    }, [stats.changedIds]);

    const handleDeselectAll = useCallback(() => {
        setSelectedPanelIds(new Set());
    }, []);
    return {
        // State
        selectedPanelIds,
        filterMode,
        setFilterMode,

        // Computed
        panelMap,
        stats,
        filteredConfigs,

        // Handlers
        handleTogglePanel,
        handleSelectAll,
        handleSelectChanges,
        handleDeselectAll,
    };
}
