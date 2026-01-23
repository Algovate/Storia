import type { Panel, Character } from "@/types/episode";
import { useVideoModelCapabilities } from "@/hooks/useVideoModelCapabilities";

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
    onGenerateShotTimelineGrid?: (options?: { saveToPanel?: boolean; regeneratePlan?: boolean }) => Promise<{ plan: any; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean }>;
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
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelineGrid,
    shotTimelinePlan,
    shotTimelineGridImage,
}: VideoTabProps) {
    // Get full model capabilities
    const modelCapabilities = useVideoModelCapabilities(videoModel);
    
    // Extract commonly used capabilities
    const supportsStartFrame = modelCapabilities?.supportsStartFrame ?? false;
    const supportsEndFrame = modelCapabilities?.supportsEndFrame ?? false;
    const supportsReferenceImage = modelCapabilities?.supportsReferenceImage ?? false;
    const supportsMultiShotNarrative = modelCapabilities?.supportsMultiShotNarrative ?? false;
    const supportsAudio = modelCapabilities?.supportsAudio ?? false;

    return (
        <div className="space-y-4 pt-1 px-1">
            {/* Start Frame Section - Always show if panel has image or end frame */}
            <StartFrameSection
                panel={panel}
                videoModel={videoModel}
                modelCapabilities={modelCapabilities}
                onStartFrameChange={onStartFrameChange}
                onPreviewImageChange={onPreviewImageChange}
            />

            {/* Shot Timeline Section - Only show if model supports multi-shot narrative */}
            {supportsMultiShotNarrative && (
                <ShotTimelineSection
                    panel={panel}
                    videoModel={videoModel}
                    modelCapabilities={modelCapabilities}
                    onPreviewImageChange={onPreviewImageChange}
                    onGenerateShotTimelineGrid={onGenerateShotTimelineGrid}
                    isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
                    shotTimelinePlan={shotTimelinePlan}
                    shotTimelineGridImage={shotTimelineGridImage}
                />
            )}

            {/* Video Effects Section */}
            <VideoEffectsSection
                videoConfig={videoConfig}
                onVideoConfigChange={onVideoConfigChange}
            />

            {/* Advanced Settings - CharacterPicker always shown, ModelAudioToggle conditional */}
            <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground/90">
                    <div className="h-3 w-0.5 rounded-full bg-orange-500" />
                    高级设置
                </div>

                <div className="p-3 rounded-lg border bg-muted/20 space-y-3">
                    {/* CharacterPicker always shown, but behavior adapts to model capabilities */}
                    <CharacterPicker
                        characters={characters}
                        selectedCharacterId={videoConfig?.characterId}
                        onSelect={(id) => onVideoConfigChange?.("characterId", id)}
                        modelCapabilities={modelCapabilities}
                    />

                    {supportsAudio && (
                        <>
                            {supportsReferenceImage && (
                                <div className="h-px bg-border/50 w-full" />
                            )}
                            <ModelAudioToggle
                                enabled={videoConfig?.enableModelAudio || false}
                                onChange={(checked) => onVideoConfigChange?.("enableModelAudio", checked)}
                            />
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
