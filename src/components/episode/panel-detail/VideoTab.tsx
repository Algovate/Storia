import { useCallback } from "react";
import type { Panel } from "@/types/episode";
import { useVideoModelCapabilities } from "@/hooks/useVideoModelCapabilities";
import { usePanelModelUpdate } from "@/hooks/usePanelModelUpdate";

// Sub-components
import { StartFrameSection } from "./StartFrameSection";
import { ShotTimelineSection } from "./ShotTimelineSection";
import { VideoEffectsSection } from "./VideoEffectsSection";
import { PanelModelSelector } from "./PanelModelSelector";
import { PanelTargetDurationSelector } from "./PanelTargetDurationSelector";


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
    episodeId: string;
    videoConfig?: VideoConfig;
    videoModel?: string | null;
    episodeVideoModel?: string; // Episode's default video model
    onVideoConfigChange?: (field: string, value: string | number | boolean) => void;
    onStartFrameChange?: (url: string | null) => void;
    onPreviewImageChange?: (url: string | null) => void;
    onPanelUpdate?: (updates: Partial<Panel>) => Promise<void>; // For updating panel fields like videoModel
    singleClipMode?: boolean; // For warning when duration exceeds model limit
    // Shot Timeline props
    onGenerateShotTimelineGrid?: (options?: { saveToPanel?: boolean; regeneratePlan?: boolean }) => Promise<{ plan: any; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean }>;
    isGeneratingShotTimelineGrid?: boolean;
    shotTimelinePlan?: any;
    shotTimelineGridImage?: string | null;
}

export function VideoTab({
    panel,
    episodeId,
    videoConfig,
    videoModel,
    episodeVideoModel,
    onVideoConfigChange,
    onStartFrameChange,
    onPreviewImageChange,
    onPanelUpdate,
    singleClipMode,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelineGrid,
    shotTimelinePlan,
    shotTimelineGridImage,
}: VideoTabProps) {
    // Get full model capabilities - use panel's custom model if set, otherwise episode default
    const effectiveVideoModel = panel.videoModel || videoModel;
    const modelCapabilities = useVideoModelCapabilities(effectiveVideoModel);

    // Extract commonly used capabilities
    const supportsMultiShotNarrative = modelCapabilities?.supportsMultiShotNarrative ?? false;

    // Use custom hook for model updates
    const { updateModel } = usePanelModelUpdate({
        modelType: "video",
        onPanelUpdate,
    });

    // Memoize the target duration change callback to prevent unnecessary re-renders
    const handleTargetDurationChange = useCallback(
        (duration: number | null) => {
            // Only update if duration is a valid number (not null)
            // Avoid setting to 0 which is invalid (models enforce min 4s)
            if (duration !== null) {
                onVideoConfigChange?.("targetDuration", duration);
            }
        },
        [onVideoConfigChange]
    );

    return (
        <div className="space-y-4 pt-1 px-1">
            {/* Video Model Selector & Target Duration - Show if episodeVideoModel is provided */}
            {episodeVideoModel && onPanelUpdate && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>模型:</span>
                    <PanelModelSelector
                        panel={panel}
                        modelType="video"
                        episodeDefaultModel={episodeVideoModel}
                        onModelChange={updateModel}
                    />
                    
                    {/* Target Duration Selector */}
                    <PanelTargetDurationSelector
                        videoModel={effectiveVideoModel}
                        modelCapabilities={modelCapabilities}
                        targetDuration={videoConfig?.targetDuration ?? null}
                        onTargetDurationChange={handleTargetDurationChange}
                        singleClipMode={singleClipMode}
                    />
                </div>
            )}
            {/* Start Frame Section - Always show if panel has image or end frame */}
            <StartFrameSection
                panel={panel}
                episodeId={episodeId}
                videoModel={effectiveVideoModel}
                modelCapabilities={modelCapabilities}
                onStartFrameChange={onStartFrameChange}
                onPreviewImageChange={onPreviewImageChange}
                shotTimelineGridImage={shotTimelineGridImage}
                onGenerateShotTimelineGrid={onGenerateShotTimelineGrid}
                isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
            />

            {/* Shot Timeline Section - Only show if model supports multi-shot narrative */}
            {supportsMultiShotNarrative && (
                <ShotTimelineSection
                    panel={panel}
                    videoModel={effectiveVideoModel}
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
        </div>
    );
}
