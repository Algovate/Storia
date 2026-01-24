"use client";

import { Type, Camera, Sparkles, Info } from "lucide-react";
import type { Panel } from "@/types/episode";
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge, useToast } from "@/components/ui";
import { ArtifactHistoryButton } from "@/components/artifacts";

import { ActionSection } from "./sections/ActionSection";
import { CinematicSection } from "./sections/CinematicSection";
import { CameraSection } from "./sections/CameraSection";
import { AtmosphereSection } from "./sections/AtmosphereSection";
import { FxSection } from "./sections/FxSection";
import { PanelImageModelSelector } from "./PanelImageModelSelector";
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
    const { success, error: showError } = useToast();
    const fxOn = isFxEnabled(panel.fxConfig);

    // Handle image model change
    const handleImageModelChange = async (newModel: string | null) => {
        if (!onPanelUpdate) {
            showError("Panel更新功能不可用");
            return;
        }

        try {
            await onPanelUpdate({ imageGenModel: newModel });
            success(newModel 
                ? `已切换到自定义模型: ${newModel}` 
                : "已恢复使用剧集默认模型"
            );
        } catch (error) {
            console.error("Failed to update image model:", error);
            showError("无法更新图像模型，请重试");
        }
    };

    return (
        <div className="h-full pt-1 px-1 flex flex-col">
            {/* Image Model Selector - Show if episodeImageModel is provided */}
            {episodeImageModel && onPanelUpdate && (
                <div className="mb-2 px-1">
                    <div className="flex items-center justify-between py-2 px-3 bg-muted/30 rounded-lg">
                        <div className="text-sm font-medium">图像生成模型</div>
                        <PanelImageModelSelector
                            panel={panel}
                            episodeImageModel={episodeImageModel}
                            onModelChange={handleImageModelChange}
                        />
                    </div>
                    
                    {/* Info message if using custom model */}
                    {panel.imageGenModel && (
                        <div className="mt-2 flex items-center gap-2 px-3 py-2 bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 rounded-lg text-sm">
                            <Info className="h-4 w-4 flex-shrink-0" />
                            <span>此分镜使用自定义图像模型，覆盖剧集默认设置</span>
                        </div>
                    )}
                </div>
            )}

            {/* History Button */}
            <div className="mb-2 px-1">
                <ArtifactHistoryButton
                    resourceType="panel"
                    resourceId={panel.id}
                    artifactType="PANEL_IMAGE"
                    variant="button"
                    size="sm"
                    resourceName={`分镜 ${panel.order + 1}`}
                    className="w-full"
                />
            </div>

            <div className="flex-1 overflow-y-auto">
                <Accordion
                    type="multiple"
                    defaultValue={["description", "photography"]}
                    className="w-full space-y-2"
                >
                {/* 1. Description */}
                <AccordionItem value="description" className="border rounded-md bg-muted/20 dark:bg-muted/30 px-2 data-[state=open]:pb-2">
                    <AccordionTrigger className="py-2 text-xs hover:no-underline">
                        <div className="flex items-center gap-2">
                            <Type className="h-3.5 w-3.5 text-purple-500" />
                            <span>画面描述</span>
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
