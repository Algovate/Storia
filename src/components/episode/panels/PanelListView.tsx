"use client";

import { useEffect, useRef, useState } from "react";
import type { Panel, Character, EpisodeItem, Scene, EpisodeLocation } from "@/types/episode";
import { PanelListItem } from "./PanelListItem";
import { cn } from "@/lib/infra/utils";
import { VideoPopup } from "./VideoPopup";
import { usePanelDragAndDrop } from "@/hooks/panels/usePanelDragAndDrop";

interface PanelListViewProps {
    panels: (Panel & { scene?: (Scene & { episodeLocation?: EpisodeLocation | null }) | null })[];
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

export function PanelListView({
    panels,
    selectedIndex,
    onSelect,
    className,
    aspectRatio,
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
}: PanelListViewProps) {
    const listRef = useRef<HTMLDivElement>(null);
    const itemRefs = useRef<(HTMLDivElement | null)[]>([]); // To track item elements for auto-scroll
    const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);

    const { getDragProps } = usePanelDragAndDrop({
        panels,
        onReorder,
        isDisabled: isGenerating,
    });

    // Auto-scroll to selected item if needed
    // Note: We might only want to do this if the selection wasn't triggered by clicking in the list itself 
    // to avoid jumpiness, but for sync with timeline/preview it's good practice.
    useEffect(() => {
        if (selectedIndex >= 0 && itemRefs.current[selectedIndex]) {
            const el = itemRefs.current[selectedIndex];
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        }
    }, [selectedIndex]);

    return (
        <div ref={listRef} className={cn("flex flex-col gap-2 p-4 overflow-y-auto h-full", className)}>
            {panels.map((panel, index) => (
                <div key={panel.id} ref={el => { itemRefs.current[index] = el }}>
                    <PanelListItem
                        panel={panel}
                        index={index}
                        isSelected={index === selectedIndex}
                        onClick={() => onSelect(index)}
                        onDoubleClick={() => onDoubleClick?.(index)}
                        aspectRatio={aspectRatio}
                        characters={characters}
                        items={items}
                        onInspectCharacter={onInspectCharacter}
                        onInspectItem={onInspectItem}
                        onPlayVideo={() => setPlayingVideoId(panel.id)}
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
                        // Drag & Drop
                        {...getDragProps(index)}
                    />
                </div>
            ))}

            {/* Empty State */}
            {panels.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                    <p>暂无分镜</p>
                </div>
            )}

            {/* Video Popup Overlay */}
            {playingVideoId && (() => {
                const playingPanel = panels.find(p => p.id === playingVideoId);
                if (!playingPanel?.videoUrl) return null;

                return (
                    <VideoPopup
                        videoUrl={playingPanel.videoUrl}
                        posterUrl={playingPanel.imageUrl}
                        onClose={() => setPlayingVideoId(null)}
                    />
                );
            })()}
        </div>
    );
}
