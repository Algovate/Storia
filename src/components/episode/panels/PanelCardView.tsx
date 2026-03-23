"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { Panel, Character, EpisodeItem } from "@/types/episode";
import { cn } from "@/lib/infra/utils";
import { ImageIcon, User, Package } from "lucide-react";
import { PanelNumberBadge } from "./PanelNumberBadge";
import { parseAndMatchCharacters, formatCameraLabel, formatTransitionLabel } from "@/lib/panels/utils";
import { VideoPopup } from "./VideoPopup";
import { VideoThumbnail } from "./VideoThumbnail";
import { PanelQuickActions } from "./PanelQuickActions";
import { usePanelDragAndDrop } from "@/hooks/panels/usePanelDragAndDrop";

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
    // Actions
    onDoubleClick?: (index: number) => void;
    onRegenerateImage?: (panelId: string) => void;
    onDryRunImage?: (panelId: string) => void;
    onGenerateVideo?: (panelId: string) => void;
    onDryRunVideo?: (panelId: string) => void;
    onDelete?: (panelId: string) => void;
    onInsertAfter?: (panelId: string) => void;
    insertingPanelId?: string | null;
    regeneratingPanelId?: string | null;
    deletingPanelId?: string | null;
    isGenerating?: boolean;
    onReorder?: (newOrder: Panel[]) => void;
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
    onInspectItem,
    onDoubleClick,
    onRegenerateImage,
    onDryRunImage,
    onGenerateVideo,
    onDryRunVideo,
    onDelete,
    onInsertAfter,
    insertingPanelId,
    regeneratingPanelId,
    deletingPanelId,
    isGenerating,
    onReorder
}: PanelCardViewProps) {
    const gridRef = useRef<HTMLDivElement>(null);
    const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
    const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);

    const { getDragProps } = usePanelDragAndDrop({
        panels,
        onReorder,
        isDisabled: isGenerating,
    });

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
                    // Parse and match characters on screen
                    const matchedCharacters = parseAndMatchCharacters(panel.charactersOnScreen, characters);

                    return (
                        <div
                            key={panel.id}
                            ref={el => { itemRefs.current[index] = el }}
                            onClick={() => onSelect(index)}
                            onDoubleClick={() => onDoubleClick?.(index)}
                            {...getDragProps(index)}
                            className={cn(
                                "group relative flex flex-col rounded-lg border cursor-pointer transition-all hover:shadow-md overflow-hidden",
                                !!onReorder && !isGenerating && "cursor-grab active:cursor-grabbing",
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
                                {panel.videoUrl ? (
                                    <VideoThumbnail
                                        videoUrl={panel.videoUrl}
                                        posterUrl={panel.imageUrl}
                                        onClick={() => setPlayingVideoId(panel.id)}
                                        playButtonSize="lg"
                                    />
                                ) : panel.imageUrl ? (
                                    <Image
                                        src={panel.imageUrl}
                                        alt={`Panel ${index + 1}`}
                                        fill
                                        priority={index === 0}
                                        className="object-cover group-hover:scale-105 transition-transform duration-200"
                                        style={{
                                            filter: "contrast(1.1) saturate(1.15) brightness(1.03)",
                                        }}
                                        sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
                                    />
                                ) : (
                                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30">
                                        <ImageIcon className="h-8 w-8" />
                                    </div>
                                )}

                                {/* Panel Number Badge */}
                                <PanelNumberBadge 
                                    panelNumber={index + 1} 
                                    variant="compact" 
                                    shotCount={panel.shots?.length || (panel.shotTimelinePlanJson ? JSON.parse(panel.shotTimelinePlanJson).phases?.length : 0)}
                                />

                                {/* Quick Actions Overlay */}
                                <PanelQuickActions
                                    className="absolute top-2 right-2 flex bg-black/60 border-white/10 z-10"
                                    onPreview={() => onDoubleClick?.(index)}
                                    onRegenerateImage={() => onRegenerateImage?.(panel.id)}
                                    onDryRunImage={() => onDryRunImage?.(panel.id)}
                                    onGenerateVideo={() => onGenerateVideo?.(panel.id)}
                                    onDryRunVideo={() => onDryRunVideo?.(panel.id)}
                                    onDelete={() => onDelete?.(panel.id)}
                                    onInsertAfter={() => onInsertAfter?.(panel.id)}
                                    isInserting={insertingPanelId === panel.id}
                                    isRegeneratingImage={regeneratingPanelId === panel.id}
                                    isDeleting={deletingPanelId === panel.id}
                                    isGenerating={isGenerating}
                                />
                            </div>

                            {/* Content */}
                            <div className="flex-1 flex flex-col gap-1.5 p-2.5 min-h-0">
                                {/* Script Preview */}
                                <div className="flex-1 min-h-0 space-y-1">
                                    {panel.action && (
                                        <div className="text-xs text-foreground/90 dark:text-foreground line-clamp-1">
                                            <span className="text-muted-foreground dark:text-muted-foreground/90 text-[10px] mr-1">动作:</span>
                                            {panel.action}
                                        </div>
                                    )}
                                    {panel.dialogue && (
                                        <div className="text-xs text-foreground/90 dark:text-foreground line-clamp-1">
                                            <span className="text-muted-foreground dark:text-muted-foreground/90 text-[10px] mr-1">对白:</span>
                                            {panel.dialogueSpeakerName
                                                ? `${panel.dialogueSpeakerName}：${panel.dialogue}`
                                                : panel.dialogue}
                                        </div>
                                    )}
                                </div>

                                {/* Character & Item Tags */}
                                {(matchedCharacters.length > 0 || (panel.items && panel.items.length > 0)) && (
                                    <div className="flex flex-wrap gap-1 mt-1">
                                        {matchedCharacters.slice(0, 2).map(char => {
                                            const f = char.defaultForm;
                                            const hasRefImage = !!(f && f.threeViewImageUrl);
                                            // const isConfirmed = hasRefImage; // Logic simplified
                                            return (
                                                <div
                                                    key={char.id}
                                                    className={cn(
                                                        "flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] border transition-colors cursor-pointer",
                                                        hasRefImage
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
                                            // const isConfirmed = hasRefImage; // Logic simplified
                                            return (
                                                <div
                                                    key={item.id}
                                                    className={cn(
                                                        "flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] border transition-colors cursor-pointer",
                                                        hasRefImage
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
                                            {[panel.cameraType, panel.cameraAngle].filter(Boolean).map(v => formatCameraLabel(v)).join(" · ")}
                                        </div>
                                    )}
                                    {panel.transitionType && (
                                        <div className="px-1.5 py-0.5 rounded text-[9px] border bg-background/50 text-muted-foreground uppercase">
                                            {formatTransitionLabel(panel.transitionType)}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Empty State */}
            {
                panels.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                        <p>暂无分镜</p>
                    </div>
                )
            }

            {/* Video Popup Overlay */}
            {
                playingVideoId && (() => {
                    const playingPanel = panels.find(p => p.id === playingVideoId);
                    if (!playingPanel?.videoUrl) return null;

                    return (
                        <VideoPopup
                            videoUrl={playingPanel.videoUrl}
                            posterUrl={playingPanel.imageUrl}
                            onClose={() => setPlayingVideoId(null)}
                        />
                    );
                })()
            }
        </div >
    );
}
