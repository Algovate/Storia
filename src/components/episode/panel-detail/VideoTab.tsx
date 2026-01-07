import { Separator } from "@/components/ui";
import type { Panel, Character } from "@/types/episode";
import type { ContinuationChainContext } from "@/types/chain";
import { getMaxDuration, supportsAudio, supportsCharacterReference } from "@/lib/video/modelCapabilities";

// Sub-components
import { DurationSlider } from "./DurationSlider";
import { KeyframeSection } from "./KeyframeSection";
import { CameraMotionPicker } from "./CameraMotionPicker";
import { TransitionPicker } from "./TransitionPicker";
import { ChainIndicator } from "./ChainIndicator";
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
    previousPanel?: Panel | null;
    videoConfig?: VideoConfig;
    videoModel?: string | null;
    characters?: Character[];
    onVideoConfigChange?: (field: string, value: string | number | boolean) => void;
    onSmartVideoAdjust?: (scope?: "all" | "video" | "audio") => Promise<void>;
    isAnalyzingVideo?: boolean;
    onStartFrameChange?: (url: string | null) => void;
    onEndFrameChange?: (url: string | null) => void;
    endFrameUrl?: string | null;
    useEndFrame?: boolean;
    onGenerateEndFrame?: () => void;
    isGeneratingEndFrame?: boolean;
    onInsertPanel?: (imageUrl: string) => void;
    onPreviewImageChange?: (url: string | null) => void;
    chainContext?: ContinuationChainContext | null;
}

export function VideoTab({
    panel,
    previousPanel,
    videoConfig,
    videoModel,
    characters = [],
    onVideoConfigChange,
    onStartFrameChange,
    onEndFrameChange,
    endFrameUrl,
    useEndFrame,
    onGenerateEndFrame,
    isGeneratingEndFrame,
    onInsertPanel,
    onPreviewImageChange,
    chainContext,
}: VideoTabProps) {
    const modelMaxDuration = getMaxDuration(videoModel);
    const showThreshold = modelMaxDuration !== Infinity ? modelMaxDuration : undefined;

    return (
        <div className="space-y-4">
            {chainContext?.isInChain && <ChainIndicator chainContext={chainContext} />}

            <DurationSlider
                duration={videoConfig?.duration || 5}
                actualDuration={videoConfig?.actualDuration}
                useEndFrame={useEndFrame}
                hasEndFrame={!!endFrameUrl}
                disabled={!!panel.durationLocked}
                durationLocked={!!panel.durationLocked}
                modelMaxDuration={showThreshold}
                onDurationChange={(value) => onVideoConfigChange?.("duration", value)}
                onDurationLockedChange={(checked) => onVideoConfigChange?.("durationLocked", checked)}
            />

            <Separator />

            <KeyframeSection
                panel={panel}
                previousPanel={previousPanel}
                endFrameUrl={endFrameUrl}
                videoModel={videoModel}
                onStartFrameChange={onStartFrameChange}
                onEndFrameChange={onEndFrameChange}
                onGenerateEndFrame={onGenerateEndFrame}
                isGeneratingEndFrame={isGeneratingEndFrame}
                onInsertPanel={onInsertPanel}
                onPreviewImageChange={onPreviewImageChange}
                chainContext={chainContext}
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


