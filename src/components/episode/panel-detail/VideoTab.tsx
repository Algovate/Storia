import { Separator } from "@/components/ui";
import type { Panel, Character } from "@/types/episode";
import type { PanelKeyframe } from "@/types/keyframes";
import { getMaxDuration, supportsAudio, supportsCharacterReference } from "@/lib/video/modelCapabilities";

// Sub-components
import { DurationSlider } from "./DurationSlider";
import { KeyframeSection } from "./KeyframeSection";
import { CameraMotionPicker } from "./CameraMotionPicker";
import { TransitionPicker } from "./TransitionPicker";
import { CharacterPicker } from "./CharacterPicker";
import { ModelAudioToggle } from "./ModelAudioToggle";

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
    onKeyframesChange?: (frames: PanelKeyframe[]) => void;
    onGenerateKeyframe?: (options: { timeRatio: number; timeSec?: number; keyframeId?: string }) => void;
    isGeneratingKeyframe?: boolean;
    onPreviewImageChange?: (url: string | null) => void;
}

export function VideoTab({
    panel,
    videoConfig,
    videoModel,
    characters = [],
    onVideoConfigChange,
    onStartFrameChange,
    onKeyframesChange,
    onGenerateKeyframe,
    isGeneratingKeyframe,
    onPreviewImageChange,
}: VideoTabProps) {
    const modelMaxDuration = getMaxDuration(videoModel);
    const showThreshold = modelMaxDuration !== Infinity ? modelMaxDuration : undefined;

    return (
        <div className="space-y-4">
            <DurationSlider
                duration={videoConfig?.duration || 5}
                actualDuration={videoConfig?.actualDuration}
                disabled={!!panel.durationLocked}
                durationLocked={!!panel.durationLocked}
                modelMaxDuration={showThreshold}
                onDurationChange={(value) => onVideoConfigChange?.("duration", value)}
                onDurationLockedChange={(checked) => onVideoConfigChange?.("durationLocked", checked)}
            />

            <Separator />

            <KeyframeSection
                panel={panel}
                videoModel={videoModel}
                onStartFrameChange={onStartFrameChange}
                onKeyframesChange={onKeyframesChange}
                onGenerateKeyframe={onGenerateKeyframe}
                isGeneratingKeyframe={isGeneratingKeyframe}
                onPreviewImageChange={onPreviewImageChange}
            />

            <Separator />

            <CameraMotionPicker
                value={videoConfig?.cameraMotion}
                onChange={(value) => onVideoConfigChange?.("cameraMotion", value)}
            />

            <Separator />

            <TransitionPicker
                value={videoConfig?.transitionType}
                onChange={(value) => onVideoConfigChange?.("transitionType", value)}
            />

            {supportsCharacterReference(videoModel) && (
                <>
                    <Separator />
                    <CharacterPicker
                        characters={characters}
                        selectedCharacterId={videoConfig?.characterId}
                        onSelect={(id) => onVideoConfigChange?.("characterId", id)}
                    />
                </>
            )}

            {supportsAudio(videoModel) && (
                <>
                    <Separator />
                    <ModelAudioToggle
                        enabled={videoConfig?.enableModelAudio || false}
                        onChange={(checked) => onVideoConfigChange?.("enableModelAudio", checked)}
                    />
                </>
            )}
        </div>
    );
}
