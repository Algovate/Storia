"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronDown, ChevronUp, MapPin, Palette, Film, ArrowRight } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/HoverCard";
import type { Scene } from "@/types/episode";

interface InlineSceneMarkerProps {
    scene: Scene;
    isExpanded: boolean;
    onToggleExpand: () => void;
    onNavigateToScene?: () => void;
    className?: string;
}

export function InlineSceneMarker({
    scene,
    isExpanded,
    onToggleExpand,
    onNavigateToScene,
    className,
}: InlineSceneMarkerProps) {
    const panelCount = scene.panels?.length || 0;
    const generatedPanels = scene.panels?.filter(p => p.imageUrl).length || 0;
    const hasReferenceImage = !!scene.episodeLocation?.imageUrl;

    return (
        <div
            className={cn(
                "relative z-10 my-2 rounded-lg border border-border bg-card/50",
                "hover:border-primary/30 transition-all duration-200",
                isExpanded && "ring-1 ring-border shadow-sm bg-card",
                className
            )}
        >
            {/* Header - Always visible */}
            <HoverCard openDelay={300}>
                <HoverCardTrigger asChild>
                    <button
                        onClick={onToggleExpand}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-primary/5 transition-colors rounded-lg"
                    >
                        {/* Scene Icon & Number */}
                        <div className="flex items-center justify-center w-8 h-8 rounded-md bg-muted text-muted-foreground">
                            <Film className="h-4 w-4" />
                        </div>

                        {/* Scene Name */}
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-foreground">
                                    {scene.name || `场景 ${scene.order + 1}`}
                                    {scene.setting && !scene.name?.includes(scene.setting) && `: ${scene.setting}`}
                                </span>
                                {panelCount > 0 && (
                                    <Badge variant="outline" className="h-5 px-1.5 text-[10px] font-normal text-muted-foreground border-border">
                                        <Film className="h-2.5 w-2.5 mr-0.5 opacity-70" />
                                        {generatedPanels}/{panelCount}
                                    </Badge>
                                )}
                            </div>
                            {!isExpanded && scene.setting && (
                                <div className="flex items-center gap-1 mt-0.5 text-xs text-muted-foreground">
                                    <MapPin className="h-3 w-3" />
                                    <span className="truncate">{scene.setting}</span>
                                </div>
                            )}
                        </div>

                        {/* Expand/Collapse Icon */}
                        <div className="shrink-0">
                            {isExpanded ? (
                                <ChevronUp className="h-4 w-4 text-muted-foreground" />
                            ) : (
                                <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            )}
                        </div>
                    </button>
                </HoverCardTrigger>

                {/* Hover Preview */}
                {hasReferenceImage && (
                    <HoverCardContent side="right" className="w-80 p-3">
                        <div className="space-y-2">
                            {scene.episodeLocation?.thumbnailUrl && (
                                <div className="relative w-full aspect-video rounded-md overflow-hidden bg-muted">
                                    <Image
                                        src={scene.episodeLocation.thumbnailUrl}
                                        alt={scene.name || scene.setting || `场景 ${scene.order}`}
                                        fill
                                        className="object-cover"
                                        sizes="320px"
                                    />
                                </div>
                            )}
                            <div>
                                <h4 className="text-sm font-semibold">
                                    {scene.name || `场景 ${scene.order + 1}`}
                                    {scene.setting && !scene.name?.includes(scene.setting) && `: ${scene.setting}`}
                                </h4>
                                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                    {scene.description.slice(0, 100)}
                                    {scene.description.length > 100 && "..."}
                                </p>
                            </div>
                        </div>
                    </HoverCardContent>
                )}
            </HoverCard>

            {/* Expanded Details */}
            {isExpanded && (
                <div className="px-4 pb-3 pt-1 space-y-2 animate-in slide-in-from-top-2 duration-200">
                    {/* Scene Metadata */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                        {scene.setting && (
                            <div className="flex items-start gap-1.5">
                                <MapPin className="h-3.5 w-3.5 mt-0.5 text-muted-foreground shrink-0" />
                                <div>
                                    <div className="text-muted-foreground text-[10px] uppercase tracking-wider">地点</div>
                                    <div className="text-foreground font-medium">{scene.setting}</div>
                                </div>
                            </div>
                        )}
                        {scene.mood && (
                            <div className="flex items-start gap-1.5">
                                <Palette className="h-3.5 w-3.5 mt-0.5 text-muted-foreground shrink-0" />
                                <div>
                                    <div className="text-muted-foreground text-[10px] uppercase tracking-wider">氛围</div>
                                    <div className="text-foreground font-medium">{scene.mood}</div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Description Preview */}
                    <div className="text-xs text-muted-foreground leading-relaxed bg-muted/30 rounded-md p-2">
                        {scene.description.slice(0, 150)}
                        {scene.description.length > 150 && "..."}
                    </div>

                    {/* Actions */}
                    {onNavigateToScene && (
                        <div className="flex gap-2 pt-1">
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs flex-1"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onNavigateToScene();
                                }}
                            >
                                编辑场景
                                <ArrowRight className="h-3 w-3 ml-1" />
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
