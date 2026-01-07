import { useState, useMemo, useCallback } from "react";
import type { Panel, SoundDesignSpec } from "@/types/episode";
import type { AudioDirectorPlan, AudioDirectorSegment } from "@/types/audioDirectorPlan";
import { getBgmMoodFromPanel } from "@/lib/audio/soundDesign";
import { useToast } from "@/components/ui";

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
        sfxVolume: number;
    };
    bgmMood: string;
    soundDesign?: SoundDesignSpec;
    bgmNarrationAdjustment?: {
        volumeReduction?: number;
        fadeOutBeforeNarration?: boolean;
        fadeInAfterNarration?: boolean;
    };
    useEndFrame?: boolean;
    reasoning: string;
}

export interface SmartVideoConfigStats {
    changedCount: number;
    endFrameCount: number;
    changedIds: Set<string>;
    endFrameIds: Set<string>;
    currentTotalDuration: number;
    recommendedTotalDuration: number;
}

interface UseSmartVideoConfigOptions {
    panels: Panel[];
    configs: VideoDirectorConfig[];
    audioDirectorPlan?: AudioDirectorPlan | string | null;
    episodeId?: string;
}

export function useSmartVideoConfig({
    panels,
    configs,
    audioDirectorPlan,
    episodeId,
}: UseSmartVideoConfigOptions) {
    const toast = useToast();

    // Selection state
    const [selectedPanelIds, setSelectedPanelIds] = useState<Set<string>>(
        () => new Set(configs.map(c => c.panelId))
    );
    const [filterMode, setFilterMode] = useState<"all" | "changes" | "endFrame">("all");
    const [isApplyingAudioPlan, setIsApplyingAudioPlan] = useState(false);
    const [isGeneratingAudioBgm, setIsGeneratingAudioBgm] = useState(false);

    // Computed values
    const panelMap = useMemo(() => new Map(panels.map(p => [p.id, p])), [panels]);

    const parsedAudioPlan = useMemo(() => {
        if (!audioDirectorPlan) return null;
        if (typeof audioDirectorPlan === "string") {
            try {
                return JSON.parse(audioDirectorPlan) as AudioDirectorPlan;
            } catch {
                return null;
            }
        }
        return audioDirectorPlan;
    }, [audioDirectorPlan]);

    const audioSegments = useMemo(() => parsedAudioPlan?.segments || [], [parsedAudioPlan]);

    const stats = useMemo((): SmartVideoConfigStats => {
        let changedCount = 0;
        let endFrameCount = 0;
        const changedIds = new Set<string>();
        const endFrameIds = new Set<string>();
        let currentTotalDuration = 0;
        let recommendedTotalDuration = 0;

        configs.forEach(config => {
            const panel = panelMap.get(config.panelId);
            if (!panel) return;

            const currentBgmMood = getBgmMoodFromPanel(panel);
            const configBgmMood = config.soundDesign?.bgm?.mood || config.bgmMood;
            const currentConfig = {
                duration: panel.videoDuration || 5,
                cameraMotion: panel.cameraMotion || "static",
                transitionType: panel.transitionType || "cut",
            };
            currentTotalDuration += currentConfig.duration;
            recommendedTotalDuration += config.duration;

            const hasChanges = Math.abs(currentConfig.duration - config.duration) > 0.5 ||
                currentConfig.cameraMotion !== config.cameraMotion ||
                currentConfig.transitionType !== config.transitionType ||
                currentBgmMood !== configBgmMood;

            if (hasChanges) {
                changedCount++;
                changedIds.add(config.panelId);
            }

            if (config.useEndFrame) {
                endFrameCount++;
                endFrameIds.add(config.panelId);
            }
        });

        return { changedCount, endFrameCount, changedIds, endFrameIds, currentTotalDuration, recommendedTotalDuration };
    }, [configs, panelMap]);

    const filteredConfigs = useMemo(() => {
        if (filterMode === "changes") {
            return configs.filter(c => stats.changedIds.has(c.panelId));
        }
        if (filterMode === "endFrame") {
            return configs.filter(c => stats.endFrameIds.has(c.panelId));
        }
        return configs;
    }, [configs, filterMode, stats]);

    const segmentStartPanelIds = useMemo(() => {
        return Array.from(new Set(audioSegments.map((segment: AudioDirectorSegment) => segment.startPanelId)));
    }, [audioSegments]);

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

    const handleSelectEndFrame = useCallback(() => {
        setSelectedPanelIds(new Set(stats.endFrameIds));
    }, [stats.endFrameIds]);

    const handleDeselectAll = useCallback(() => {
        setSelectedPanelIds(new Set());
    }, []);

    const handleApplyAudioPlan = useCallback(async () => {
        if (!episodeId) return;
        setIsApplyingAudioPlan(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/audio-director/apply`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({}),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || "应用失败");
            }
            toast.success("音频计划已应用");
        } catch (error) {
            const message = error instanceof Error ? error.message : "应用失败";
            toast.error(`音频计划应用失败: ${message}`);
        } finally {
            setIsApplyingAudioPlan(false);
        }
    }, [episodeId, toast]);

    const handleGenerateAudioBgm = useCallback(async () => {
        if (!episodeId || segmentStartPanelIds.length === 0) return;
        setIsGeneratingAudioBgm(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/sound-design/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    panelIds: segmentStartPanelIds,
                    generateBGM: true,
                    generateSFX: false,
                }),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || "生成失败");
            }
            toast.success("已提交分段 BGM 生成任务");
        } catch (error) {
            const message = error instanceof Error ? error.message : "生成失败";
            toast.error(`BGM 生成失败: ${message}`);
        } finally {
            setIsGeneratingAudioBgm(false);
        }
    }, [episodeId, segmentStartPanelIds, toast]);

    return {
        // State
        selectedPanelIds,
        filterMode,
        setFilterMode,
        isApplyingAudioPlan,
        isGeneratingAudioBgm,

        // Computed
        panelMap,
        audioSegments,
        stats,
        filteredConfigs,
        segmentStartPanelIds,

        // Handlers
        handleTogglePanel,
        handleSelectAll,
        handleSelectChanges,
        handleSelectEndFrame,
        handleDeselectAll,
        handleApplyAudioPlan,
        handleGenerateAudioBgm,
    };
}
