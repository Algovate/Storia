import type { Panel } from "@/types/episode";
import { useVideoModelCapabilities } from "@/hooks/useVideoModelCapabilities";

// Sub-components
import { StartFrameSection } from "./StartFrameSection";
import { ShotTimelineSection } from "./ShotTimelineSection";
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
    episodeId: string;
    videoConfig?: VideoConfig;
    videoModel?: string | null;
    onVideoConfigChange?: (field: string, value: string | number | boolean) => void;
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
    episodeId,
    videoConfig,
    videoModel,
    onVideoConfigChange,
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
    const supportsMultiShotNarrative = modelCapabilities?.supportsMultiShotNarrative ?? false;

    return (
        <div className="space-y-4 pt-1 px-1">
            {/* Start Frame Section - Always show if panel has image or end frame */}
            <StartFrameSection
                panel={panel}
                episodeId={episodeId}
                videoModel={videoModel}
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
        </div>
    );
}
