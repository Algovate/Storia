"use client";

import { useCallback } from "react";
import type { Panel } from "@/types/episode";
import { useVideoModelCapabilities } from "@/hooks/useVideoModelCapabilities";
import { useActiveModels } from "@/hooks/useActiveModels";
import { usePanelModelUpdate } from "@/hooks/usePanelModelUpdate";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { AlertTriangle, Settings2, Volume2, VolumeX } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/Label";
import { VideoGenerationAdvancedDialog } from "../video/VideoGenerationAdvancedDialog";
import type { Character, EpisodeItem, EpisodeLocation } from "@/types/episode";
import { cn } from "@/lib/infra/utils";
import { parseShotTimelinePlan } from "@/hooks/panels/useShotTimelineStateSync";
import { hasCameraMotionConflict } from "@/lib/video/utils/cameraMotionConflict";

// Sub-components
import { ActionSection } from "./sections/ActionSection";
import { VisualReferenceSection } from "./visual-reference";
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

interface MotionTabProps {
    panel: Panel;
    episodeId: string;
    videoConfig?: VideoConfig;
    videoModel?: string | null;
    episodeVideoModel?: string; // Episode's default video model
    onVideoConfigChange?: (field: string, value: string | number | boolean) => void;
    onPanelChange?: (field: string, value: string, targetPanelId?: string) => void; // For ActionSection
    onStartFrameChange?: (url: string | null) => void;
    onOpenImageLightbox?: (url: string, title: string) => void;
    onPanelUpdate?: (updates: Partial<Panel>) => Promise<void>; // For updating panel fields like videoModel
    singleClipMode?: boolean; // For warning when duration exceeds model limit
    // Shot Timeline props
    onGenerateShotTimelineGrid?: (options?: { saveToPanel?: boolean; regeneratePlan?: boolean }) => Promise<{ plan: any; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean }>;
    isGeneratingShotTimelineGrid?: boolean;
    onGridDryRun?: () => Promise<void>;
    shotTimelinePlan?: any;
    shotTimelineGridImage?: string | null;
    onGenerateVideo?: (model: string) => Promise<void>;
    characters?: Character[];
    items?: EpisodeItem[];
    locations?: EpisodeLocation[];
    isGenerating?: boolean;
}

export function MotionTab({
    panel,
    episodeId,
    videoConfig,
    videoModel,
    episodeVideoModel,
    onVideoConfigChange,
    onPanelChange,
    onStartFrameChange,
    onOpenImageLightbox,
    onPanelUpdate,
    singleClipMode,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelineGrid,
    onGridDryRun,
    shotTimelinePlan,
    shotTimelineGridImage,
    onGenerateVideo,
    characters,
    items,
    locations,
    isGenerating,
}: MotionTabProps) {
    const [isAdvancedDialogOpen, setIsAdvancedDialogOpen] = useState(false);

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

    const resolvedShotTimelinePlan = (
        shotTimelinePlan &&
        typeof shotTimelinePlan === "object" &&
        Array.isArray((shotTimelinePlan as { phases?: unknown[] }).phases)
    )
        ? shotTimelinePlan
        : parseShotTimelinePlan(panel.shotTimelinePlanJson);
    const hasMotionConflict = hasCameraMotionConflict(
        videoConfig?.cameraMotion || panel.cameraMotion || null,
        resolvedShotTimelinePlan
    );

    return (
        <div className="space-y-4 pt-1 px-1">
            {/* Action Description Section - Always Visible */}
            {onPanelChange && (
                <div className="pb-2">
                    <ActionSection panel={panel} onPanelChange={onPanelChange} />
                </div>
            )}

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

                    {/* Model Audio Toggle (Conditional) */}
                    {modelCapabilities?.supportsAudio && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                const currentSpec = panel.soundDesignSpec || {};
                                onPanelUpdate?.({
                                    soundDesignSpec: {
                                        ...currentSpec,
                                        enableModelAudio: !(panel.soundDesignSpec?.enableModelAudio)
                                    }
                                });
                            }}
                            className={cn(
                                "h-8 px-2 gap-1.5 transition-all ml-1",
                                panel.soundDesignSpec?.enableModelAudio
                                    ? "bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 border border-emerald-500/20"
                                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                            )}
                            title="启用音效生成 (Enable Audio Generation)"
                        >
                            {panel.soundDesignSpec?.enableModelAudio ? (
                                <Volume2 className="h-3.5 w-3.5" />
                            ) : (
                                <VolumeX className="h-3.5 w-3.5" />
                            )}
                            <span className="text-[10px] font-medium">音效</span>
                        </Button>
                    )}

                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 ml-auto"
                        onClick={() => setIsAdvancedDialogOpen(true)}
                        title="高级生成设置"
                    >
                        <Settings2 className="h-3.5 w-3.5" />
                    </Button>
                </div>
            )}
            {/* Visual Reference Section - Handles start frame, end frame, and grid */}
            <VisualReferenceSection
                panel={panel}
                episodeId={episodeId}
                videoModel={effectiveVideoModel}
                modelCapabilities={modelCapabilities}
                onStartFrameChange={onStartFrameChange}
                onOpenImageLightbox={onOpenImageLightbox}
                shotTimelineGridImage={shotTimelineGridImage}
                onGenerateShotTimelineGrid={onGenerateShotTimelineGrid}
                isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
                onGridDryRun={onGridDryRun}
                onPanelChange={onPanelUpdate ? (field: string, value: unknown) => {
                    onPanelUpdate({ [field]: value } as Partial<Panel>);
                } : undefined}
            />

            {/* Shot Timeline Section - Displays multi-shot narrative plan (read-only) */}
            {supportsMultiShotNarrative && (
                <ShotTimelineSection
                    panel={panel}
                    shotTimelinePlan={shotTimelinePlan}
                    onPlanChange={(newPlan) => {
                        if (onPanelUpdate) {
                            onPanelUpdate({
                                shotTimelinePlanJson: newPlan ? JSON.stringify(newPlan) : null,
                            });
                        }
                    }}
                />
            )}

            {hasMotionConflict && (
                <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-2">
                    <div className="flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <div>
                            当前全局镜头运动与 Phase 运镜不一致。
                            生成时将优先参考 Phase 运镜，建议同步调整“视频效果”中的镜头运动。
                        </div>
                    </div>
                </div>
            )}

            {/* Video Effects Section */}
            <VideoEffectsSection
                videoConfig={videoConfig}
                onVideoConfigChange={onVideoConfigChange}
            />

            <VideoGenerationAdvancedDialog
                isOpen={isAdvancedDialogOpen}
                onClose={() => setIsAdvancedDialogOpen(false)}
                panel={panel}
                episodeId={episodeId}
                onGenerate={async (model) => {
                    if (onGenerateVideo) {
                        await onGenerateVideo(model);
                    }
                }}
                onUpdatePanel={async (updates) => {
                    if (onPanelUpdate) {
                        await onPanelUpdate(updates);
                    }
                }}
                characters={characters || []}
                items={items || []}
                locations={locations || []}
                isGenerating={isGenerating}
                videoModel={effectiveVideoModel}
                // Grid Props
                onGenerateShotTimelineGrid={onGenerateShotTimelineGrid}
                isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
                shotTimelineGridImage={shotTimelineGridImage}
                // Timeline Props
                shotTimelinePlan={shotTimelinePlan}
                onPlanChange={(newPlan) => {
                    if (onPanelUpdate) {
                        onPanelUpdate({
                            shotTimelinePlanJson: newPlan ? JSON.stringify(newPlan) : null,
                        });
                    }
                }}
            />
        </div>
    );
}
