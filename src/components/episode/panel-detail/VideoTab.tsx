import { Separator, Switch } from "@/components/ui";
import type { Panel, Character } from "@/types/episode";
import { getMaxDuration, supportsAudio, supportsCharacterReference } from "@/lib/video/modelCapabilities";
import { isContinuationChain } from "@/lib/panels/chain";
import { GitBranch } from "lucide-react";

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
    characterId?: string; // For consistency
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
}: VideoTabProps) {
    // Get max duration for the current model
    const modelMaxDuration = getMaxDuration(videoModel);
    // If Infinity, don't show threshold
    const showThreshold = modelMaxDuration !== Infinity ? modelMaxDuration : undefined;

    return (
        <div className="space-y-4">
            {/* Continuation Chain Indicator */}
            {isContinuationChain(panel, previousPanel || undefined) && (
                <div className="bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 rounded-lg p-3">
                    <div className="flex items-center gap-2 text-orange-600 dark:text-orange-400 text-sm font-medium">
                        <GitBranch className="h-4 w-4" />
                        <span>延续分镜链</span>
                    </div>
                    <p className="text-xs text-orange-500 dark:text-orange-500/70 mt-1">
                        此分镜延续自前一分镜，建议保持镜头运动和转场参数一致。
                    </p>
                </div>
            )}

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
                previousPanel={previousPanel}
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

            {/* Character Reference (Consistency) */}
            {supportsCharacterReference(videoModel) && (
                <>
                    <Separator />
                    <div className="space-y-3">
                        <div className="flex flex-col space-y-1">
                            <span className="text-sm font-medium leading-none">角色一致性</span>
                            <span className="text-[10px] text-muted-foreground">
                                选择参考角色以保持画面人物一致
                            </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            {/* Empty/None Option */}
                            <button
                                onClick={() => onVideoConfigChange?.("characterId", "")}
                                className={`flex items-center justify-center p-2 rounded-lg border text-xs transition-colors ${!videoConfig?.characterId
                                    ? "bg-primary/10 border-primary text-primary"
                                    : "hover:bg-muted"
                                    }`}
                            >
                                <span className={!videoConfig?.characterId ? "font-medium" : ""}>不指定</span>
                            </button>

                            {characters.map(char => {
                                const refImage = char.referenceImages?.find(img => img.isConfirmed && img.imageType === 'portrait')
                                    || char.referenceImages?.find(img => img.isConfirmed)
                                    || char.referenceImages?.[0];
                                const imageUrl = refImage?.imageUrl || char.seriesCharacter?.imageUrl;
                                return (
                                    <button
                                        key={char.id}
                                        onClick={() => onVideoConfigChange?.("characterId", char.id)}
                                        className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-colors ${videoConfig?.characterId === char.id
                                            ? "bg-primary/10 border-primary"
                                            : "hover:bg-muted"
                                            }`}
                                    >
                                        {imageUrl ? (
                                            <div
                                                className="w-6 h-6 rounded-full bg-cover bg-center shrink-0 border"
                                                style={{ backgroundImage: `url(${imageUrl})` }}
                                            />
                                        ) : (
                                            <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center shrink-0 text-[10px]">
                                                {char.name.charAt(0)}
                                            </div>
                                        )}
                                        <div className="min-w-0">
                                            <div className={`text-xs truncate ${videoConfig?.characterId === char.id ? "font-medium text-primary" : ""}`}>
                                                {char.name}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                        {characters.length === 0 && (
                            <p className="text-[10px] text-amber-600 bg-amber-50 p-2 rounded">
                                当前剧集没有配置角色，请先在角色表中添加。
                            </p>
                        )}
                    </div>
                </>
            )}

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
