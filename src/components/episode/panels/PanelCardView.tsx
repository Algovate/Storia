"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import type { Panel, Character, EpisodeItem } from "@/types/episode";
import { cn } from "@/lib/infra/utils";
import { ImageIcon, Mic, Video, Volume2, Clock, User, Package } from "lucide-react";
import { useAudioSettings } from "@/hooks/useAudioSettings";

interface PanelCardViewProps {
    panels: Panel[];
    selectedIndex: number;
    onSelect: (index: number) => void;
    className?: string;
    aspectRatio?: string;
    characters: Character[];
    items: EpisodeItem[];
    onInspectCharacter: (id: string) => void;
    onInspectItem: (id: string) => void;
}

export function PanelCardView({
    panels,
    selectedIndex,
    onSelect,
    className,
    aspectRatio = "16/9",
    characters,
    items,
    onInspectCharacter,
    onInspectItem
}: PanelCardViewProps) {
    const { audioEnabled } = useAudioSettings();
    const gridRef = useRef<HTMLDivElement>(null);
    const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

    // Auto-scroll to selected item if needed
    useEffect(() => {
        if (selectedIndex >= 0 && itemRefs.current[selectedIndex]) {
            const el = itemRefs.current[selectedIndex];
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        }
    }, [selectedIndex]);

    // Determine aspect ratio for the thumbnail container
    const ratio = aspectRatio.includes(":") ? aspectRatio.replace(":", "/") : aspectRatio;

    return (
        <div ref={gridRef} className={cn("p-4 overflow-y-auto h-full", className)}>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {panels.map((panel, index) => {
                    const hasImage = !!panel.imageUrl;
                    const hasAudio = !!panel.audioUrl;
                    const hasVideo = !!panel.videoUrl;

                    // Parse characters on screen
                    const matchedCharacters = (() => {
                        if (!panel.charactersOnScreen || !characters.length) return [];
                        const names = panel.charactersOnScreen.split(/[,，、]/).map(s => s.trim()).filter(Boolean);
                        return names.map(name =>
                            characters.find(c => c.name.toLowerCase() === name.toLowerCase())
                        ).filter((c): c is Character => !!c);
                    })();

                    // Check for SFX presence
                    const hasSfx = (() => {
                        try {
                            if (!panel.soundDesignSpec) return false;
                            const spec = typeof panel.soundDesignSpec === 'string' ? JSON.parse(panel.soundDesignSpec) : panel.soundDesignSpec;
                            return (spec.bgm?.trackId && spec.bgm.action === 'start') || spec.soundEffects?.some((s: { trackId?: string }) => s.trackId);
                        } catch {
                            return false;
                        }
                    })();

                    return (
                        <div
                            key={panel.id}
                            ref={el => { itemRefs.current[index] = el }}
                            onClick={() => onSelect(index)}
                            className={cn(
                                "group relative flex flex-col rounded-lg border cursor-pointer transition-all hover:shadow-md overflow-hidden",
                                selectedIndex === index
                                    ? "ring-2 ring-primary border-primary shadow-lg"
                                    : "border-border/40 hover:border-border/80 bg-background"
                            )}
                        >
                            {/* Thumbnail */}
                            <div
                                className="relative w-full bg-muted/20 overflow-hidden"
                                style={{ aspectRatio: ratio }}
                            >
                                {panel.imageUrl ? (
                                    <Image
                                        src={panel.imageUrl}
                                        alt={`Panel ${index + 1}`}
                                        fill
                                        className="object-cover group-hover:scale-105 transition-transform duration-200"
                                        sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
                                    />
                                ) : (
                                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30">
                                        <ImageIcon className="h-8 w-8" />
                                    </div>
                                )}

                                {/* Panel Number Badge */}
                                <div className="absolute top-2 left-2 px-2 py-1 bg-black/70 text-white text-xs font-medium rounded">
                                    #{index + 1}
                                </div>

                                {/* Duration Badge */}
                                <div className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/70 text-white text-[10px] rounded flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    <span>{((panel.videoDuration || panel.targetVideoDuration || 5)).toFixed(1)}s</span>
                                </div>

                                {/* Status Indicators Overlay */}
                                <div className="absolute top-2 right-2 flex gap-1">
                                    <div className={cn(
                                        "p-1 rounded bg-black/60 backdrop-blur-sm",
                                        hasImage && "bg-blue-500/80"
                                    )}>
                                        <ImageIcon className="h-3 w-3 text-white" />
                                    </div>
                                    {/* Audio indicators - Only show when audio is enabled */}
                                    {audioEnabled && (
                                        <>
                                            <div className={cn(
                                                "p-1 rounded bg-black/60 backdrop-blur-sm",
                                                hasAudio && "bg-purple-500/80"
                                            )}>
                                                <Mic className="h-3 w-3 text-white" />
                                            </div>
                                            <div className={cn(
                                                "p-1 rounded bg-black/60 backdrop-blur-sm",
                                                hasSfx && "bg-amber-500/80"
                                            )}>
                                                <Volume2 className="h-3 w-3 text-white" />
                                            </div>
                                        </>
                                    )}
                                    <div className={cn(
                                        "p-1 rounded bg-black/60 backdrop-blur-sm",
                                        hasVideo && "bg-green-500/80"
                                    )}>
                                        <Video className="h-3 w-3 text-white" />
                                    </div>
                                </div>
                            </div>

                            {/* Content */}
                            <div className="flex-1 flex flex-col gap-1.5 p-2.5 min-h-0">
                                {/* Script Preview */}
                                <div className="flex-1 min-h-0 space-y-1">
                                    {panel.action && (
                                        <div className="text-xs text-foreground/90 line-clamp-1">
                                            <span className="text-muted-foreground text-[10px] mr-1">动作:</span>
                                            {panel.action}
                                        </div>
                                    )}
                                    {panel.dialogue && (
                                        <div className="text-xs text-foreground/90 line-clamp-1">
                                            <span className="text-muted-foreground text-[10px] mr-1">对白:</span>
                                            {panel.dialogue}
                                        </div>
                                    )}
                                    {panel.narration && (
                                        <div className="text-xs text-foreground/70 italic line-clamp-1">
                                            <span className="text-muted-foreground text-[10px] mr-1">旁白:</span>
                                            {panel.narration}
                                        </div>
                                    )}
                                </div>

                                {/* Character & Item Tags */}
                                {(matchedCharacters.length > 0 || (panel.items && panel.items.length > 0)) && (
                                    <div className="flex flex-wrap gap-1 mt-1">
                                        {matchedCharacters.slice(0, 2).map(char => {
                                            const hasRefImage = char.referenceImages && char.referenceImages.length > 0;
                                            const isConfirmed = hasRefImage && char.referenceImages?.some(img => img.isConfirmed);
                                            return (
                                                <div
                                                    key={char.id}
                                                    className={cn(
                                                        "flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] border transition-colors cursor-pointer",
                                                        isConfirmed
                                                            ? "bg-green-500/10 text-green-600 border-green-200 dark:border-green-800"
                                                            : (hasRefImage
                                                                ? "bg-amber-500/10 text-amber-600 border-amber-200 dark:border-amber-800"
                                                                : "bg-muted text-muted-foreground border-border")
                                                    )}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onInspectCharacter(char.id);
                                                    }}
                                                    title={char.name}
                                                >
                                                    <User className="h-2.5 w-2.5" />
                                                    <span className="max-w-[40px] truncate">{char.name}</span>
                                                </div>
                                            );
                                        })}
                                        {panel.items?.slice(0, 2).map(item => {
                                            const hasRefImage = !!item.imageUrl;
                                            const isConfirmed = hasRefImage && item.isConfirmed;
                                            return (
                                                <div
                                                    key={item.id}
                                                    className={cn(
                                                        "flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] border transition-colors cursor-pointer",
                                                        isConfirmed
                                                            ? "bg-green-500/10 text-green-600 border-green-200 dark:border-green-800"
                                                            : (hasRefImage
                                                                ? "bg-amber-500/10 text-amber-600 border-amber-200 dark:border-amber-800"
                                                                : "bg-muted text-muted-foreground border-border")
                                                    )}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onInspectItem(item.id);
                                                    }}
                                                    title={item.name}
                                                >
                                                    <Package className="h-2.5 w-2.5" />
                                                    <span className="max-w-[40px] truncate">{item.name}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Shot Info */}
                                <div className="flex items-center gap-1.5 mt-auto pt-1.5 border-t border-border/40">
                                    {(panel.cameraType || panel.cameraAngle) && (
                                        <div className="px-1.5 py-0.5 rounded text-[9px] border bg-background/50 text-muted-foreground">
                                            {[panel.cameraType, panel.cameraAngle].filter(Boolean).join(" · ")}
                                        </div>
                                    )}
                                    {panel.transitionType && (
                                        <div className="px-1.5 py-0.5 rounded text-[9px] border bg-background/50 text-muted-foreground uppercase">
                                            {panel.transitionType}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Empty State */}
            {panels.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                    <p>暂无分镜</p>
                </div>
            )}
        </div>
    );
}
