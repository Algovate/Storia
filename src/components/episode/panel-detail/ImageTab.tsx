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

import { ActionSection } from "./sections/ActionSection";
import { CinematicSection } from "./sections/CinematicSection";
import { CameraSection } from "./sections/CameraSection";
import { StartFrameDescriptionSection } from "./sections/StartFrameDescriptionSection";
import { AtmosphereSection } from "./sections/AtmosphereSection";
import { FxSection } from "./sections/FxSection";
import { PanelModelSelector } from "./PanelModelSelector";
import { isFxEnabled } from "@/lib/fx/utils";

interface ImageTabProps {
    panel: Panel;
    episodeImageModel?: string; // Episode's default image model
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
    onPanelUpdate?: (updates: Partial<Panel>) => Promise<void>; // For updating panel fields like imageGenModel
}

export function ImageTab({
    panel,
    episodeImageModel,
    onPanelChange,
    onPanelUpdate,
}: ImageTabProps) {
    const fxOn = isFxEnabled(panel.fxConfig);

    // Use custom hook for model updates
    const { updateModel } = usePanelModelUpdate({
        modelType: "image",
        onPanelUpdate,
    });

    return (
        <div className="h-full pt-1 px-1 flex flex-col">
            {/* Compact header: Model Selector + History Button */}
            <div className="mb-3 px-1 flex items-center justify-between gap-2">
                {episodeImageModel && onPanelUpdate ? (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>首帧图模型:</span>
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
                />
            </div>

            <div className="flex-1 overflow-y-auto">
                <Accordion
                    type="multiple"
                    defaultValue={["description", "photography"]}
                    className="w-full space-y-2"
                >
                    {/* 1. Video Description (action) */}
                    <AccordionItem value="description" className="border rounded-md bg-muted/20 dark:bg-muted/30 px-2 data-[state=open]:pb-2">
                        <AccordionTrigger className="py-2 text-xs hover:no-underline">
                            <div className="flex items-center gap-2">
                                <Type className="h-3.5 w-3.5 text-purple-500" />
                                <span>视频描述</span>
                            </div>
                        </AccordionTrigger>
                        <AccordionContent className="pb-0" forceMount>
                            <ActionSection panel={panel} onPanelChange={onPanelChange} />
                        </AccordionContent>
                    </AccordionItem>

                    {/* 2. Photography (Cinematic + Camera) */}
                    <AccordionItem value="photography" className="border rounded-md bg-muted/20 dark:bg-muted/30 px-2 data-[state=open]:pb-2">
                        <AccordionTrigger className="py-2 text-xs hover:no-underline">
                            <div className="flex items-center gap-2">
                                <Camera className="h-3.5 w-3.5 text-blue-500" />
                                <span>摄影与镜头</span>
                            </div>
                        </AccordionTrigger>
                        <AccordionContent className="pb-0 space-y-3">
                            <StartFrameDescriptionSection panel={panel} onPanelChange={onPanelChange} />
                            <div className="mx-1 h-px bg-border/40" />
                            <CinematicSection panel={panel} onPanelChange={onPanelChange} />
                            <div className="mx-1 h-px bg-border/40" />
                            <CameraSection panel={panel} onPanelChange={onPanelChange} />
                        </AccordionContent>
                    </AccordionItem>

                    {/* 3. Mood & FX */}
                    <AccordionItem value="mood" className="border rounded-md bg-muted/20 dark:bg-muted/30 px-2 data-[state=open]:pb-2">
                        <AccordionTrigger className="py-2 text-xs hover:no-underline">
                            <div className="flex items-center gap-2">
                                <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                                <span>氛围与特效</span>
                                {fxOn && (
                                    <Badge variant="secondary" className="h-4 px-1 text-[9px] font-normal text-emerald-600 bg-emerald-500/10 border-0">
                                        FX ON
                                    </Badge>
                                )}
                            </div>
                        </AccordionTrigger>
                        <AccordionContent className="pb-0 space-y-3">
                            <AtmosphereSection panel={panel} onPanelChange={onPanelChange} />
                            <div className="mx-1 h-px bg-border/40" />
                            <FxSection panel={panel} onPanelChange={onPanelChange} />
                        </AccordionContent>
                    </AccordionItem>
                </Accordion>
            </div>
        </div>
    );
}
