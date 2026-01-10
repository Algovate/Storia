"use client";

import { useMemo } from "react";
import { ScrollArea } from "@/components/ui";
import { ScriptBeatCard } from "./ScriptBeatCard";
import { LayoutList, ChevronRight } from "lucide-react";
import type { EnhancedScriptBeat } from "@/types/script";
import type { Scene } from "@/types/episode";

interface EnhancedScriptBeatBoardProps {
    beats: EnhancedScriptBeat[];
    className?: string;
    selectedBeatId?: string | null;
    onBeatSelect?: (beatId: string) => void;
    scenes?: Scene[];
    onSceneClick?: (sceneId: string) => void;
}

export function EnhancedScriptBeatBoard({
    beats,
    className,
    selectedBeatId,
    onBeatSelect,
    scenes = [],
    onSceneClick,
}: EnhancedScriptBeatBoardProps) {
    // Build beat-to-scenes mapping
    const beatSceneMap = useMemo(() => {
        const map = new Map<string, Scene[]>();

        beats.forEach((beat) => {
            if (beat.sceneIds && beat.sceneIds.length > 0) {
                const beatScenes = scenes.filter((scene) =>
                    beat.sceneIds!.includes(scene.id)
                );
                map.set(beat.id, beatScenes);
            }
        });

        return map;
    }, [beats, scenes]);

    if (!beats || beats.length === 0) {
        return (
            <div className="h-full flex items-center justify-center text-muted-foreground text-sm p-8 text-center">
                <div className="space-y-2">
                    <LayoutList className="h-8 w-8 mx-auto opacity-30" />
                    <p className="text-xs">使用 AI 解析生成节拍</p>
                </div>
            </div>
        );
    }

    return (
        <ScrollArea className={className}>
            <div className="p-3 space-y-1.5">
                {beats.map((beat, index) => {
                    const beatScenes = beatSceneMap.get(beat.id) || [];
                    const isSelected = selectedBeatId === beat.id;

                    return (
                        <div key={beat.id || index} className="space-y-1">
                            <button
                                onClick={() => onBeatSelect?.(beat.id)}
                                className="w-full text-left"
                            >
                                <ScriptBeatCard
                                    beat={beat}
                                    index={index}
                                    isSelected={isSelected}
                                    qualityScore={beat.qualityScore}
                                />
                            </button>

                            {/* Associated Scenes (when beat is selected) */}
                            {isSelected && beatScenes.length > 0 && (
                                <div className="ml-4 pl-3 border-l-2 border-primary/20 space-y-1">
                                    {beatScenes.map((scene) => (
                                        <div
                                            key={scene.id}
                                            className="pointer-events-auto"
                                        >
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onSceneClick?.(scene.id);
                                                }}
                                                className="w-full group"
                                            >
                                                <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 border border-transparent hover:bg-muted hover:border-border transition-all text-xs">
                                                    <ChevronRight className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                                                    <div className="flex-1 min-w-0">
                                                        <div className="font-medium text-foreground truncate">
                                                            {scene.name || `场景 ${scene.order + 1}`}
                                                        </div>
                                                        <div className="text-muted-foreground truncate">
                                                            {scene.panels?.length || 0} 个分镜
                                                        </div>
                                                    </div>
                                                </div>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </ScrollArea>
    );
}
