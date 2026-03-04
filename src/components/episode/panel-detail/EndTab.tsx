"use client";

import { useState, useCallback } from "react";
import type { Panel, Character, EpisodeItem, EpisodeLocation } from "@/types/episode";
import { Button } from "@/components/ui/Button";
import { Settings2, Volume2, VolumeX, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/infra/utils";

import { PanelModelSelector } from "./PanelModelSelector";
import { PanelTargetDurationSelector } from "./PanelTargetDurationSelector";
import { VideoGenerationAdvancedDialog } from "../video/VideoGenerationAdvancedDialog";
import { IsolatedReferenceFrame } from "./visual-reference/IsolatedReferenceFrame";
import { VideoEffectsSection } from "./VideoEffectsSection";

import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";
import { usePanelModelUpdate } from "@/hooks/usePanelModelUpdate";
import { parseShotTimelinePlan } from "@/hooks/panels/useShotTimelineStateSync";
import { hasCameraMotionConflict } from "@/lib/video/utils/cameraMotionConflict";
import type { GenerationEngine } from "@/lib/video/utils/videoConfigUtils";

// Include VideoConfig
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

interface EndTabProps {
    panel: Panel;
    episodeId: string;

    // Video configurations & models
    videoConfig?: VideoConfig;
    videoModel?: string | null;
    episodeVideoModel?: string; // Episode's default video model
    modelCapabilities?: VideoModelCapabilities | null;

    // Callbacks
    onVideoConfigChange?: (field: string, value: string | number | boolean) => void;
    onPanelChange?: (field: string, value: string, targetPanelId?: string) => void;
    onPanelUpdate?: (updates: Partial<Panel>) => Promise<void>;

    // Generation & other actions
    onGenerateVideo?: (model: string) => Promise<void>;
    isGeneratingVideo?: boolean;
    generationEngine?: GenerationEngine;

    // Visual Reference: End Frame
    onStartFrameChange?: (url: string | null) => void; // Required if End uses it occasionally? End Frame doesn't need this, but IsolatedReferenceFrame props expects it.
    onOpenImageLightbox?: (url: string, title: string) => void;

    characters?: Character[];
    items?: EpisodeItem[];
    locations?: EpisodeLocation[];

    shotTimelinePlan?: any;

    // Advanced dialog control (lifted to parent header)
    isAdvancedDialogOpen?: boolean;
    setIsAdvancedDialogOpen?: (open: boolean) => void;

    // Missing passed props that the VideoGenerationAdvancedDialog might need
    onGenerateShotTimelineGrid?: (options?: any) => Promise<any>;
    isGeneratingShotTimelineGrid?: boolean;
    shotTimelineGridImage?: string | null;
}

export function EndTab({
    panel,
    episodeId,
    videoConfig,
    videoModel,
    episodeVideoModel,
    modelCapabilities,
    onVideoConfigChange,
    onPanelChange,
    onPanelUpdate,
    onGenerateVideo,
    isGeneratingVideo,
    onOpenImageLightbox,
    characters,
    items,
    locations,
    shotTimelinePlan,
    isAdvancedDialogOpen = false,
    setIsAdvancedDialogOpen,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelineGrid,
    shotTimelineGridImage,
}: EndTabProps) {
    // Advanced dialog state is now lifted to parent, but keep local fallback
    const [localDialogOpen, setLocalDialogOpen] = useState(false);
    const dialogOpen = isAdvancedDialogOpen ?? localDialogOpen;
    const setDialogOpen = setIsAdvancedDialogOpen ?? setLocalDialogOpen;

    const { updateModel } = usePanelModelUpdate({
        modelType: "video",
        onPanelUpdate,
    });

    const handleTargetDurationChange = useCallback(
        (duration: number | null) => {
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
        <div className="space-y-4 pt-4 px-3 h-full overflow-y-auto pb-4">
            {/* End Frame Reference Card */}
            {modelCapabilities?.supportsEndFrame !== false && (
                <IsolatedReferenceFrame
                    frameType="end"
                    panel={panel}
                    episodeId={episodeId}
                    videoModel={videoModel}
                    modelCapabilities={modelCapabilities}
                    onOpenImageLightbox={onOpenImageLightbox}
                    onPanelChange={onPanelUpdate ? (field: string, value: unknown) => {
                        onPanelUpdate({ [field]: value } as Partial<Panel>);
                    } : undefined}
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
                isOpen={dialogOpen}
                onClose={() => setDialogOpen(false)}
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
                isGenerating={isGeneratingVideo}
                videoModel={videoModel || episodeVideoModel || ""}

                // Pass grid/timeline props
                onGenerateShotTimelineGrid={onGenerateShotTimelineGrid}
                isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
                shotTimelineGridImage={shotTimelineGridImage}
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
