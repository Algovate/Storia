import type { Panel, Character } from "@/types/episode";
import { supportsAudio, supportsCharacterReference } from "@/lib/video/modelCapabilities";

// Sub-components
import { StartFrameSection } from "./StartFrameSection";
import { ShotTimelineSection } from "./ShotTimelineSection";
import { CharacterPicker } from "./CharacterPicker";
import { ModelAudioToggle } from "./ModelAudioToggle";
import { CAMERA_MOTIONS } from "./CameraMotionPicker";
import { TRANSITIONS } from "./TransitionPicker";
import { VideoEffectsSection } from "./VideoEffectsSection";
import { cn } from "@/lib/infra/utils";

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

            {(supportsCharacterReference(videoModel) || supportsAudio(videoModel)) && (
                <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground/90">
                        <div className="h-3 w-0.5 rounded-full bg-orange-500" />
                        高级设置
                    </div>

                    <div className="p-3 rounded-lg border bg-muted/20 space-y-3">
                        {supportsCharacterReference(videoModel) && (
                            <CharacterPicker
                                characters={characters}
                                selectedCharacterId={videoConfig?.characterId}
                                onSelect={(id) => onVideoConfigChange?.("characterId", id)}
                            />
                        )}

                        {supportsCharacterReference(videoModel) && supportsAudio(videoModel) && (
                            <div className="h-px bg-border/50 w-full" />
                        )}

                        {supportsAudio(videoModel) && (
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
