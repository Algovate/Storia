"use client";

import type { Panel } from "@/types/episode";
import { ArtifactHistoryButton } from "@/components/artifacts";
import { usePanelModelUpdate } from "@/hooks/usePanelModelUpdate";
import { IsolatedReferenceFrame } from "./visual-reference/IsolatedReferenceFrame";
import { ShotTimelineSection } from "./ShotTimelineSection";
import { PanelModelSelector } from "./PanelModelSelector";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";

interface NarrativeTabProps {
    panel: Panel;
    episodeId: string;
    episodeImageModel?: string; // Episode's default image model
    videoModel?: string | null;
    modelCapabilities?: VideoModelCapabilities | null;
    onPanelChange?: (field: string, value: string, targetPanelId?: string) => void;
    onPanelUpdate?: (updates: Partial<Panel>) => Promise<void>;

    // Grid Props
    shotTimelineGridImage?: string | null;
    onGenerateShotTimelineGrid?: (options?: { saveToPanel?: boolean; regeneratePlan?: boolean }) => Promise<any>;
    isGeneratingShotTimelineGrid?: boolean;
    onGridDryRun?: () => Promise<void>;
    onOpenImageLightbox?: (url: string, title: string) => void;

    // Timeline Props
    shotTimelinePlan?: any;
    supportsMultiShotNarrative: boolean;
}

export function NarrativeTab({
    panel,
    episodeId,
    episodeImageModel,
    videoModel,
    modelCapabilities,
    onPanelUpdate,
    shotTimelineGridImage,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelineGrid,
    onGridDryRun,
    onOpenImageLightbox,
    shotTimelinePlan,
    supportsMultiShotNarrative,
}: NarrativeTabProps) {
    const { updateModel } = usePanelModelUpdate({
        modelType: "image",
        onPanelUpdate,
    });

    return (
        <div className="h-full flex flex-col pt-2">
            <div className="px-3 mb-3 flex items-center justify-between gap-2">
                {episodeImageModel && onPanelUpdate ? (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <PanelModelSelector
                            panel={panel}
                            modelType="image"
                            episodeDefaultModel={episodeImageModel}
                            onModelChange={updateModel}
                        />
                    </div>
                ) : (
                    <div />
                )}
                <ArtifactHistoryButton
                    resourceType="panel"
                    resourceId={panel.id}
                    artifactType="GRID_IMAGE"
                    variant="button"
                    size="sm"
                    resourceName={`分镜 ${panel.order + 1}`}
                    className="h-7 text-xs text-muted-foreground hover:text-foreground"
                />
            </div>

            <div className="mx-3 mb-3 h-px bg-border/40" />

            <div className="flex-1 overflow-y-auto space-y-4 px-3 pb-4">
                {/* Grid Preview Reference Card */}
                {modelCapabilities && (
                    <IsolatedReferenceFrame
                        frameType="grid"
                        panel={panel}
                        episodeId={episodeId}
                        videoModel={videoModel}
                        modelCapabilities={modelCapabilities}
                        shotTimelineGridImage={shotTimelineGridImage}
                        onGenerateShotTimelineGrid={onGenerateShotTimelineGrid}
                        isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
                        onGridDryRun={onGridDryRun}
                        onOpenImageLightbox={onOpenImageLightbox}
                    />
                )}

                {/* Shot Timeline Section */}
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
            </div>
        </div>
    );
}
