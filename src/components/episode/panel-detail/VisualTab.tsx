"use client";

import { Type, Camera, Sparkles } from "lucide-react";
import type { Panel } from "@/types/episode";
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui";
import { ArtifactHistoryButton } from "@/components/artifacts";
import { usePanelModelUpdate } from "@/hooks/usePanelModelUpdate";

import { NarrativeContentSection } from "./sections/NarrativeContentSection";

import { ActionSection } from "./sections/ActionSection";
import { CinematicSection } from "./sections/CinematicSection";
import { CameraSection } from "./sections/CameraSection";
import { StartFrameDescriptionSection } from "./sections/StartFrameDescriptionSection";
import { AtmosphereSection } from "./sections/AtmosphereSection";
import { FxSection } from "./sections/FxSection";
import { PanelModelSelector } from "./PanelModelSelector";
import { isFxEnabled } from "@/lib/fx/utils";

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
    const fxOn = isFxEnabled(panel.fxConfig);

    // Use custom hook for model updates
    const { updateModel } = usePanelModelUpdate({
        modelType: "image",
        onPanelUpdate,
    });

    return (
        <div className="h-full flex flex-col pt-2">

            {/* 0. Script Context (Scanning) */}
            <div className="px-3 pb-2 shrink-0">
                <NarrativeContentSection panel={panel} onPanelChange={onPanelChange} />
            </div>

            {/* 1. Main Action Description - Always Visible */}
            <div className="px-3 pb-2 shrink-0">
                <ActionSection panel={panel} onPanelChange={onPanelChange} />
            </div>

            {/* 1.5 Start Frame Description - Always Visible (Moved from Accordion) */}
            <div className="px-3 pb-4 shrink-0">
                <StartFrameDescriptionSection panel={panel} onPanelChange={onPanelChange} />
            </div>

            <div className="mx-3 mb-3 h-px bg-border/40" />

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

            {/* 3. Detailed Settings (Scrollable) */}
            <div className="flex-1 overflow-y-auto px-3 pb-4">
                <Accordion
                    type="multiple"
                    defaultValue={["photography", "mood"]}
                    className="w-full space-y-3"
                >
                    {/* Photography Group */}
                    <AccordionItem value="photography" className="border rounded-lg bg-muted/20 dark:bg-muted/10 px-3 transition-colors data-[state=open]:bg-muted/30">
                        <AccordionTrigger className="py-2.5 text-xs hover:no-underline font-medium">
                            <div className="flex items-center gap-2">
                                <Camera className="h-3.5 w-3.5 text-blue-500" />
                                <span>摄影与镜头</span>
                            </div>
                        </AccordionTrigger>
                        <AccordionContent className="pb-3 space-y-4 pt-1">
                            {/* StartFrameMovedOut */}
                            <CinematicSection panel={panel} onPanelChange={onPanelChange} />
                            <div className="h-px bg-border/40" />
                            <CameraSection panel={panel} onPanelChange={onPanelChange} />
                        </AccordionContent>
                    </AccordionItem>

                    {/* Atmosphere Group */}
                    <AccordionItem value="mood" className="border rounded-lg bg-muted/20 dark:bg-muted/10 px-3 transition-colors data-[state=open]:bg-muted/30">
                        <AccordionTrigger className="py-2.5 text-xs hover:no-underline font-medium">
                            <div className="flex items-center gap-2">
                                <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                                <span>氛围与特效</span>
                                {fxOn && (
                                    <Badge variant="secondary" className="h-4 px-1 text-[9px] font-normal text-emerald-600 bg-emerald-500/10 border-0">
                                        ON
                                    </Badge>
                                )}
                            </div>
                        </AccordionTrigger>
                        <AccordionContent className="pb-3 space-y-4 pt-1">
                            <AtmosphereSection panel={panel} onPanelChange={onPanelChange} />
                            <div className="h-px bg-border/40" />
                            <FxSection panel={panel} onPanelChange={onPanelChange} />
                        </AccordionContent>
                    </AccordionItem>
                </Accordion>
            </div>
        </div>
    );
}
