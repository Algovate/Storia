import type { Panel, Character } from "@/types/episode";
import { useActiveModels } from "@/hooks/useActiveModels";
import { useMemo } from "react";

// Sub-components
import { StartFrameSection } from "./StartFrameSection";
import { ShotTimelineSection } from "./ShotTimelineSection";
import { CharacterPicker } from "./CharacterPicker";
import { ModelAudioToggle } from "./ModelAudioToggle";

import { VideoEffectsSection } from "./VideoEffectsSection";


interface VideoConfig {
    duration: number;
    cameraMotion: string;
    transitionType: string;
    bgmMood: string;
    enableModelAudio?: boolean;
    durationLocked?: boolean;
    actualDuration?: number;
    targetDuration: number | null;
    characterId?: string;
}

interface VideoTabProps {
    panel: Panel;
    videoConfig?: VideoConfig;
    videoModel?: string | null;
    characters?: Character[];
    onVideoConfigChange?: (field: string, value: string | number | boolean) => void;
    onSmartVideoAdjust?: (scope?: "all" | "video" | "audio") => Promise<void>;
    isAnalyzingVideo?: boolean;
    onStartFrameChange?: (url: string | null) => void;
    onPreviewImageChange?: (url: string | null) => void;
    // Shot Timeline props
    onGenerateShotTimelinePlan?: (options?: { saveToPanel?: boolean; dryRun?: boolean }) => Promise<{ plan: any; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean; dryRunResult?: any }>;
    onGenerateShotTimelineGrid?: (options?: { saveToPanel?: boolean; regeneratePlan?: boolean }) => Promise<{ plan: any; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean }>;
    isGeneratingShotTimelinePlan?: boolean;
    isGeneratingShotTimelineGrid?: boolean;
    shotTimelinePlan?: any;
    shotTimelineGridImage?: string | null;
}

export function VideoTab({
    panel,
    videoConfig,
    videoModel,
    characters = [],
    onVideoConfigChange,
    isAnalyzingVideo,
    onStartFrameChange,
    onPreviewImageChange,
    onGenerateShotTimelinePlan,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelinePlan,
    isGeneratingShotTimelineGrid,
    shotTimelinePlan,
    shotTimelineGridImage,
}: VideoTabProps) {
    // Fetch video models with capabilities from API (client-safe)
    const { models: videoModels } = useActiveModels("video", { withCapabilities: true });
    
    // Get capabilities for the current video model
    const modelCapabilities = useMemo(() => {
        if (!videoModel) return null;
        const model = videoModels.find(m => m.id === videoModel);
        return model?.detailedCapabilities as {
            supportsAudio?: boolean;
            supportsReferenceImage?: boolean;
        } | undefined;
    }, [videoModel, videoModels]);
    
    const supportsAudio = modelCapabilities?.supportsAudio ?? false;
    const supportsReferenceImage = modelCapabilities?.supportsReferenceImage ?? false;

    return (
        <div className="space-y-4 pt-1 px-1">
            <StartFrameSection
                panel={panel}
                onStartFrameChange={onStartFrameChange}
                onPreviewImageChange={onPreviewImageChange}
            />

            <ShotTimelineSection
                panel={panel}
                onPreviewImageChange={onPreviewImageChange}
                onGenerateShotTimelinePlan={onGenerateShotTimelinePlan}
                onGenerateShotTimelineGrid={onGenerateShotTimelineGrid}
                isGeneratingShotTimelinePlan={isGeneratingShotTimelinePlan}
                isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
                shotTimelinePlan={shotTimelinePlan}
                shotTimelineGridImage={shotTimelineGridImage}
            />

            {/* Video Effects Section */}
            <VideoEffectsSection
                videoConfig={videoConfig}
                onVideoConfigChange={onVideoConfigChange}
            />

            {(supportsReferenceImage || supportsAudio) && (
                <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground/90">
                        <div className="h-3 w-0.5 rounded-full bg-orange-500" />
                        高级设置
                    </div>

                    <div className="p-3 rounded-lg border bg-muted/20 space-y-3">
                        {supportsReferenceImage && (
                            <CharacterPicker
                                characters={characters}
                                selectedCharacterId={videoConfig?.characterId}
                                onSelect={(id) => onVideoConfigChange?.("characterId", id)}
                            />
                        )}

                        {supportsReferenceImage && supportsAudio && (
                            <div className="h-px bg-border/50 w-full" />
                        )}

                        {supportsAudio && (
                            <ModelAudioToggle
                                enabled={videoConfig?.enableModelAudio || false}
                                onChange={(checked) => onVideoConfigChange?.("enableModelAudio", checked)}
                            />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
