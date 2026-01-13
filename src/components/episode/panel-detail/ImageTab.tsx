"use client";

import { Type, Camera, Sparkles, Settings2 } from "lucide-react";
import type { Panel } from "@/types/episode";
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui";

import { ActionSection } from "./sections/ActionSection";
import { CinematicSection } from "./sections/CinematicSection";
import { CameraSection } from "./sections/CameraSection";
import { AtmosphereSection } from "./sections/AtmosphereSection";
import { FxSection } from "./sections/FxSection";
import { AdvancedSection } from "./sections/AdvancedSection";
import { isFxEnabled } from "@/lib/fx/utils";

interface ImageTabProps {
    panel: Panel;
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
}

export function ImageTab({
    panel,
    onPanelChange,
}: ImageTabProps) {
    const fxOn = isFxEnabled(panel.fxConfig);

    return (
        <div className="h-full pt-1 px-1">
            <Accordion
                type="multiple"
                defaultValue={["description", "photography"]}
                className="w-full space-y-2"
            >
                {/* 1. Description */}
                <AccordionItem value="description" className="border rounded-md bg-muted/20 px-2 data-[state=open]:pb-2">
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
                <AccordionItem value="photography" className="border rounded-md bg-muted/20 px-2 data-[state=open]:pb-2">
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
                <AccordionItem value="mood" className="border rounded-md bg-muted/20 px-2 data-[state=open]:pb-2">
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

                {/* 4. Advanced */}
                <AccordionItem value="advanced" className="border rounded-md bg-muted/20 px-2 data-[state=open]:pb-2">
                    <AccordionTrigger className="py-2 text-xs hover:no-underline text-muted-foreground/80">
                        <div className="flex items-center gap-2">
                            <Settings2 className="h-3.5 w-3.5" />
                            <span>高级设置</span>
                        </div>
                    </AccordionTrigger>
                    <AccordionContent className="pb-0">
                        <AdvancedSection panel={panel} onPanelChange={onPanelChange} />
                    </AccordionContent>
                </AccordionItem>
            </Accordion>
        </div>
    );
}
