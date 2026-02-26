"use client";

import type { Panel } from "@/types/episode";
import { IsolatedReferenceFrame } from "./visual-reference/IsolatedReferenceFrame";
import { ShotTimelineSection } from "./ShotTimelineSection";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";

interface NarrativeTabProps {
    panel: Panel;
    episodeId: string;
    episodeImageModel?: string;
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
    return (
        <div className="space-y-4 pt-4 px-3 h-full overflow-y-auto">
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
                    episodeImageModel={episodeImageModel}
                    onPanelUpdate={onPanelUpdate}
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
    );
}
