import { Separator, Switch } from "@/components/ui";
import type { Panel } from "@/types/episode";
import { getMaxDuration, supportsAudio } from "@/lib/video/modelCapabilities";

// Import sub-components
import { DurationSlider } from "./DurationSlider";
import { KeyframeSection } from "./KeyframeSection";
import { CameraMotionPicker } from "./CameraMotionPicker";
import { TransitionPicker } from "./TransitionPicker";

interface VideoConfig {
    duration: number;
    cameraMotion: string;
    transitionType: string;
    bgmMood: string;
    enableModelAudio?: boolean;
    durationLocked?: boolean;
    actualDuration?: number;
    targetDuration: number | null;
}

interface VideoTabProps {
    panel: Panel;
    videoConfig?: VideoConfig;
    videoModel?: string | null;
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
}

export function VideoTab({
    panel,
    videoConfig,
    videoModel,
    onVideoConfigChange,
    onStartFrameChange,
    onEndFrameChange,
    endFrameUrl,
    useEndFrame,
    onGenerateEndFrame,
    isGeneratingEndFrame,
    onInsertPanel,
    onPreviewImageChange,
}: VideoTabProps) {
    // Get max duration for the current model
    const modelMaxDuration = getMaxDuration(videoModel);
    // If Infinity, don't show threshold
    const showThreshold = modelMaxDuration !== Infinity ? modelMaxDuration : undefined;

    return (
        <div className="space-y-4">
            {/* Duration Slider (Target + Actual + Lock) */}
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

            {/* Keyframes (Start/End) */}
            <KeyframeSection
                panel={panel}
                endFrameUrl={endFrameUrl}
                videoModel={videoModel}
                onStartFrameChange={onStartFrameChange}
                onEndFrameChange={onEndFrameChange}
                onGenerateEndFrame={onGenerateEndFrame}
                isGeneratingEndFrame={isGeneratingEndFrame}
                onInsertPanel={onInsertPanel}
                onPreviewImageChange={onPreviewImageChange}
            />

            <Separator />

            {/* Camera Motion */}
            <CameraMotionPicker
                value={videoConfig?.cameraMotion}
                onChange={(value) => onVideoConfigChange?.("cameraMotion", value)}
            />

            <Separator />

            {/* Transition Effect */}
            <TransitionPicker
                value={videoConfig?.transitionType}
                onChange={(value) => onVideoConfigChange?.("transitionType", value)}
            />

            {/* Model Audio Toggle */}
            {supportsAudio(videoModel) && (
                <>
                    <Separator />
                    <div className="flex items-center justify-between space-x-2">
                        <div className="flex flex-col space-y-1">
                            <span className="text-sm font-medium leading-none">环境音效</span>
                            <span className="text-[10px] text-muted-foreground">
                                由 Seedance 模型生成画面音效
                            </span>
                        </div>
                        <Switch
                            checked={videoConfig?.enableModelAudio || false}
                            onCheckedChange={(checked) => onVideoConfigChange?.("enableModelAudio", checked)}
                        />
                    </div>
                </>
            )}
        </div>
    );
}
