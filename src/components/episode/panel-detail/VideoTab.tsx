import { Separator } from "@/components/ui";
import type { Panel, Character } from "@/types/episode";
import type { PanelKeyframe } from "@/types/keyframes";
import { getMaxDuration, supportsAudio, supportsCharacterReference } from "@/lib/video/modelCapabilities";

// Sub-components

import { KeyframeSection } from "./KeyframeSection";
import { CharacterPicker } from "./CharacterPicker";
import { ModelAudioToggle } from "./ModelAudioToggle";
import { CAMERA_MOTIONS } from "./CameraMotionPicker";
import { TRANSITIONS } from "./TransitionPicker";
import { cn } from "@/lib/utils";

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
    onPanelChange?: (field: string, value: string) => void;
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
    onPanelChange,
}: VideoTabProps) {
    const modelMaxDuration = getMaxDuration(videoModel);
    const showThreshold = modelMaxDuration !== Infinity ? modelMaxDuration : undefined;

    return (
        <div className="space-y-4 pt-1 px-1">
            <KeyframeSection
                panel={panel}
                videoModel={videoModel}
                onStartFrameChange={onStartFrameChange}
                onKeyframesChange={onKeyframesChange}
                onGenerateKeyframe={onGenerateKeyframe}
                isGeneratingKeyframe={isGeneratingKeyframe}
                onPreviewImageChange={onPreviewImageChange}
            />

            {/* Cinematic Parameters (Lens & Lighting) */}
            <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground/90">
                    <div className="h-3 w-0.5 rounded-full bg-blue-500" />
                    摄影参数
                </div>

                <div className="grid grid-cols-3 gap-2 p-3 rounded-lg border bg-muted/20">
                    {/* Time of Day */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider block">
                            光影时刻
                        </label>
                        <select
                            value={panel.timeOfDay || ""}
                            onChange={(e) => onPanelChange?.("timeOfDay", e.target.value)}
                            className="w-full h-7 rounded-md border border-input bg-background px-2 text-[11px] focus:ring-1 focus:ring-primary/20"
                        >
                            <option value="">自动</option>
                            <option value="golden_hour">🌅 黄金时刻</option>
                            <option value="blue_hour">🌆 蓝调时刻</option>
                            <option value="noon">☀️ 正午</option>
                            <option value="night">🌙 夜晚</option>
                            <option value="overcast">☁️ 阴天</option>
                        </select>
                    </div>

                    {/* Focal Length */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider block">
                            镜头焦距
                        </label>
                        <select
                            value={panel.focalLength || ""}
                            onChange={(e) => onPanelChange?.("focalLength", e.target.value)}
                            className="w-full h-7 rounded-md border border-input bg-background px-2 text-[11px] focus:ring-1 focus:ring-primary/20"
                        >
                            <option value="">自动</option>
                            <option value="16mm">16mm (超广)</option>
                            <option value="24mm">24mm (广角)</option>
                            <option value="35mm">35mm (标准)</option>
                            <option value="50mm">50mm (人眼)</option>
                            <option value="85mm">85mm (特写)</option>
                            <option value="macro">Macro (微距)</option>
                        </select>
                    </div>

                    {/* Depth of Field */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider block">
                            景深效果
                        </label>
                        <select
                            value={panel.depthOfField || ""}
                            onChange={(e) => onPanelChange?.("depthOfField", e.target.value)}
                            className="w-full h-7 rounded-md border border-input bg-background px-2 text-[11px] focus:ring-1 focus:ring-primary/20"
                        >
                            <option value="">自动</option>
                            <option value="shallow">浅景深 (虚化)</option>
                            <option value="medium">标准景深</option>
                            <option value="deep">深景深 (清晰)</option>
                            <option value="bokeh">✨ 强虚化</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Video Effects Section */}
            <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground/90">
                    <div className="h-3 w-0.5 rounded-full bg-green-500" />
                    视频效果
                </div>

                <div className="space-y-3 p-3 rounded-lg border bg-muted/20">
                    {/* Camera Motion */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                            镜头运动
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                            {CAMERA_MOTIONS.map((motion) => (
                                <button
                                    key={motion.value}
                                    onClick={() => onVideoConfigChange?.("cameraMotion", motion.value)}
                                    className={cn(
                                        "flex flex-col items-center justify-center py-1.5 px-1 rounded-md border transition-all gap-0.5",
                                        videoConfig?.cameraMotion === motion.value
                                            ? "bg-primary/5 border-primary text-primary shadow-sm"
                                            : "bg-background border-border/50 hover:bg-muted text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    <span className="text-sm leading-none">{motion.icon}</span>
                                    <span className="text-[10px] font-medium scale-90">{motion.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="h-px bg-border/50 w-full" />

                    {/* Transition */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                            转场效果
                        </label>
                        <div className="grid grid-cols-4 gap-2">
                            {TRANSITIONS.map((trans) => (
                                <button
                                    key={trans.value}
                                    onClick={() => onVideoConfigChange?.("transitionType", trans.value)}
                                    className={cn(
                                        "py-1.5 rounded-md text-[10px] font-medium transition-all border text-center",
                                        videoConfig?.transitionType === trans.value
                                            ? "bg-primary/5 border-primary text-primary shadow-sm"
                                            : "bg-background border-border/50 hover:bg-muted text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    {trans.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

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
