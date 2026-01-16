import type { Panel, Character } from "@/types/episode";
import { supportsAudio, supportsCharacterReference } from "@/lib/video/modelCapabilities";

// Sub-components
import { VideoResultSection } from "./VideoResultSection";
import { StartFrameSection } from "./StartFrameSection";
import { ShotTimelineSection } from "./ShotTimelineSection";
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
    onPreviewImageChange?: (url: string | null) => void;
    // Shot Timeline props
    onGenerateShotTimelinePlan?: (options?: { saveToPanel?: boolean }) => Promise<{ plan: any; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean }>;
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
            <VideoResultSection panel={panel} />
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
