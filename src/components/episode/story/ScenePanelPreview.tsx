"use client";

import { useMemo } from "react";
import { ScrollArea } from "@/components/ui";
import { Eye } from "lucide-react";
import type { Scene } from "@/types/episode";
import { cn } from "@/lib/infra/utils";

interface ScenePanelPreviewProps {
    scenes: Scene[];
    selectedSceneId?: string | null;
    onSceneSelect?: (sceneId: string) => void;
    highlightedSceneIds?: string[];
    className?: string;
}

export function ScenePanelPreview({
    scenes,
    selectedSceneId,
    onSceneSelect,
    highlightedSceneIds = [],
    className,
}: ScenePanelPreviewProps) {
    // Group scenes by their order
    const sortedScenes = useMemo(() => {
        return [...scenes].sort((a, b) => a.order - b.order);
    }, [scenes]);

    if (!scenes || scenes.length === 0) {
        return (
            <div className="h-full flex items-center justify-center text-muted-foreground text-sm p-8 text-center">
                <div className="space-y-2">
                    <Eye className="h-8 w-8 mx-auto opacity-30" />
                    <p className="text-xs">解析故事后显示场景和分镜</p>
                </div>
            </div>
        );
    }

    return (
        <ScrollArea className={className}>
            <div className="p-3 space-y-2">
                {sortedScenes.map((scene) => {
                    const isHighlighted = highlightedSceneIds.includes(scene.id);
                    const isSelected = selectedSceneId === scene.id;
                    const panelCount = scene.panels?.length || 0;

                    return (
                        <div key={scene.id} className="space-y-1">
                            <button
                                onClick={() => onSceneSelect?.(scene.id)}
                                className="w-full text-left group"
                            >
                                <div
                                    className={cn(
                                        "p-3 rounded-lg transition-all duration-200",
                                        "border",
                                        isSelected && "ring-1 ring-primary border-primary", // Selected state
                                        isHighlighted
                                            ? "bg-accent border-accent-foreground/20" // Highlighted (from search params)
                                            : "bg-card border-border", // Default
                                        "hover:bg-accent/5 hover:border-primary/30"
                                    )}
                                >
                                    <div className="flex items-start justify-between gap-2 mb-2">
                                        <div className="flex-1 min-w-0">
                                            <div className="text-sm font-medium text-foreground mb-1 leading-tight">
                                                {scene.name || `场景 ${scene.order + 1}`}
                                            </div>
                                            {(scene.episodeLocation?.name || scene.episodeLocation?.setting) && (
                                                <div className="text-xs text-muted-foreground line-clamp-2">
                                                    {scene.episodeLocation?.name || scene.episodeLocation?.setting}
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex-shrink-0 text-xs text-muted-foreground">
                                            #{scene.order}
                                        </div>
                                    </div>

                                    {scene.mood && (
                                        <div className="mb-2">
                                            <span className="inline-flex px-2 py-0.5 rounded text-[10px] bg-muted text-muted-foreground">
                                                {scene.mood}
                                            </span>
                                        </div>
                                    )}

                                    {/* Panels */}
                                    {panelCount > 0 && (
                                        <div className="space-y-1 pt-2 border-t border-border/50">
                                            <div className="text-[10px] text-muted-foreground mb-1.5">
                                                分镜 ({panelCount})
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                {scene.panels?.slice(0, 4).map((panel, idx) => (
                                                    <div
                                                        key={panel.id || idx}
                                                        className="p-2 rounded bg-muted/30 border border-border"
                                                    >
                                                        <div className="flex items-center gap-1.5 mb-1">
                                                            <div className="w-4 h-4 rounded bg-muted flex items-center justify-center text-[9px] text-muted-foreground font-medium">
                                                                {idx + 1}
                                                            </div>
                                                            <div className="text-[9px] text-muted-foreground truncate flex-1">
                                                                {panel.cameraType}
                                                            </div>
                                                        </div>
                                                        <div className="text-[10px] text-foreground/80 line-clamp-2 leading-tight">
                                                            {panel.action}
                                                        </div>
                                                    </div>
                                                ))}
                                                {panelCount > 4 && (
                                                    <div className="p-2 rounded bg-muted/5 border border-muted/20 flex items-center justify-center text-[10px] text-muted-foreground">
                                                        +{panelCount - 4} 更多
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </button>
                        </div>
                    );
                })}
            </div>
        </ScrollArea>
    );
}
