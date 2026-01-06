import { Separator, Switch } from "@/components/ui";
import type { Panel } from "@/types/episode";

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
    return (
        <div className="space-y-4">
            {/* Duration Slider */}
            <DurationSlider
                duration={videoConfig?.duration || 5}
                useEndFrame={useEndFrame}
                hasEndFrame={!!endFrameUrl}
                disabled={!!panel.durationLocked}
                onDurationChange={(value) => onVideoConfigChange?.("duration", value)}
            />
            {videoConfig?.actualDuration && Math.abs(videoConfig.actualDuration - (videoConfig.duration || 5)) > 0.1 && (
                <div className="text-xs text-muted-foreground text-right px-1">
                    实际生成时长: {videoConfig.actualDuration.toFixed(1)}s
                </div>
            )}

            <div className="flex items-center justify-between space-x-2">
                <div className="flex flex-col space-y-1">
                    <span className="text-sm font-medium leading-none">锁定时长</span>
                    <span className="text-[10px] text-muted-foreground">
                        开启后，AI 会遵循当前时长预算
                    </span>
                </div>
                <Switch
                    checked={!!panel.durationLocked}
                    onCheckedChange={(checked) => onVideoConfigChange?.("durationLocked", checked)}
                />
            </div>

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

            <Separator />

            {/* Model Audio Toggle */}
            <div className="flex items-center justify-between space-x-2">
                <div className="flex flex-col space-y-1">
                    <span className="text-sm font-medium leading-none">环境音效</span>
                    <span className="text-[10px] text-muted-foreground">
                        仅支持 Seedance 1.5 Pro 模型
                    </span>
                </div>
                <Switch
                    checked={videoConfig?.enableModelAudio || false}
                    onCheckedChange={(checked) => onVideoConfigChange?.("enableModelAudio", checked)}
                />
            </div>
        </div>
    );
}
