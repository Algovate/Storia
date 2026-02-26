"use client";

import type { Panel } from "@/types/episode";
import { ArtifactHistoryButton } from "@/components/artifacts";
import { usePanelModelUpdate } from "@/hooks/usePanelModelUpdate";

import { CinematicSection } from "./sections/CinematicSection";
import { StartFrameDescriptionSection } from "./sections/StartFrameDescriptionSection";
import { FxSection } from "./sections/FxSection";
import { PanelModelSelector } from "./PanelModelSelector";
import { IsolatedReferenceFrame } from "./visual-reference/IsolatedReferenceFrame";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";

interface StartTabProps {
    panel: Panel;
    episodeId: string;
    episodeImageModel?: string; // Episode's default image model
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
    onPanelUpdate?: (updates: Partial<Panel>) => Promise<void>;
    // Visual Reference Props
    videoModel?: string | null;
    modelCapabilities?: VideoModelCapabilities | null;
    onStartFrameChange?: (url: string | null) => void;
    onOpenImageLightbox?: (url: string, title: string) => void;
}

export function StartTab({
    panel,
    episodeId,
    episodeImageModel,
    onPanelChange,
    onPanelUpdate,
    videoModel,
    modelCapabilities,
    onStartFrameChange,
    onOpenImageLightbox,
}: StartTabProps) {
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
                    artifactType="PANEL_IMAGE"
                    variant="button"
                    size="sm"
                    resourceName={`分镜 ${panel.order + 1}`}
                    className="h-7 text-xs text-muted-foreground hover:text-foreground"
                />
            </div>

            <div className="mx-3 mb-3 h-px bg-border/40" />

            <div className="flex-1 overflow-y-auto px-3 pb-4">
                {/* Visual Reference: Start Frame */}
                {modelCapabilities?.supportsStartFrame !== false && (
                    <div className="mb-4">
                        <IsolatedReferenceFrame
                            frameType="start"
                            panel={panel}
                            episodeId={episodeId}
                            videoModel={videoModel}
                            modelCapabilities={modelCapabilities}
                            onStartFrameChange={onStartFrameChange}
                            onOpenImageLightbox={onOpenImageLightbox}
                        />
                    </div>
                )}

                <div className="pb-4 shrink-0">
                    <StartFrameDescriptionSection panel={panel} onPanelChange={onPanelChange} />
                </div>

                <div className="pt-2">
                    <div className="flex flex-wrap items-center gap-6 border rounded-lg bg-card shadow-sm px-4 py-3">
                        <div className="flex-1 min-w-fit">
                            <CinematicSection panel={panel} onPanelChange={onPanelChange} />
                        </div>
                        <div className="hidden md:block w-px h-10 bg-border/60 shrink-0" />
                        <div className="shrink-0 min-w-fit pr-2">
                            <FxSection panel={panel} onPanelChange={onPanelChange} hideSlider={true} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
