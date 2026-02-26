"use client";

import type { Panel } from "@/types/episode";
import { ArtifactHistoryButton } from "@/components/artifacts";
import { usePanelModelUpdate } from "@/hooks/usePanelModelUpdate";

import { CinematicSection } from "./sections/CinematicSection";
import { StartFrameDescriptionSection } from "./sections/StartFrameDescriptionSection";
import { FxSection } from "./sections/FxSection";
import { PanelModelSelector } from "./PanelModelSelector";

interface VisualTabProps {
    panel: Panel;
    episodeImageModel?: string; // Episode's default image model
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
    onPanelUpdate?: (updates: Partial<Panel>) => Promise<void>; // For updating panel fields like imageGenModel
}

export function VisualTab({
    panel,
    episodeImageModel,
    onPanelChange,
    onPanelUpdate,
}: VisualTabProps) {
    // Use custom hook for model updates
    const { updateModel } = usePanelModelUpdate({
        modelType: "image",
        onPanelUpdate,
    });

    return (
        <div className="h-full flex flex-col pt-2">
            {/* 2. Model Selector & History (Compact Bar) */}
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

            {/* Start Frame Description - Always Visible (Moved from Accordion) */}
            <div className="px-3 pb-4 shrink-0">
                <StartFrameDescriptionSection panel={panel} onPanelChange={onPanelChange} />
            </div>

            {/* 3. Detailed Settings (Scrollable) */}
            <div className="flex-1 overflow-y-auto px-3 pb-4">
                {/* Visual Attributes (Photography & Effects) */}
                <div className="pt-2">
                    <div className="flex flex-wrap items-center gap-6 border rounded-lg bg-card shadow-sm px-4 py-3">
                        {/* Photography (Time/Focal/Depth) */}
                        <div className="flex-1 min-w-fit">
                            <CinematicSection panel={panel} onPanelChange={onPanelChange} />
                        </div>

                        {/* Separator */}
                        <div className="hidden md:block w-px h-10 bg-border/60 shrink-0" />

                        {/* Atmosphere & Effects Toggle */}
                        <div className="shrink-0 min-w-fit pr-2">
                            <FxSection panel={panel} onPanelChange={onPanelChange} hideSlider={true} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
