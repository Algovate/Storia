"use client";

import { useEffect, useRef } from "react";
import type { Panel, Character, EpisodeItem, Scene, EpisodeLocation } from "@/types/episode";
import { PanelListItem } from "./PanelListItem";
import { cn } from "@/lib/infra/utils";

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
    onInspectItem
}: PanelListViewProps) {
    const listRef = useRef<HTMLDivElement>(null);
    const itemRefs = useRef<(HTMLDivElement | null)[]>([]); // To track item elements for auto-scroll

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
                        aspectRatio={aspectRatio}
                        characters={characters}
                        items={items}
                        onInspectCharacter={onInspectCharacter}
                        onInspectItem={onInspectItem}
                    />
                </div>
            ))}

            {/* Empty State */}
            {panels.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                    <p>暂无分镜</p>
                </div>
            )}
        </div>
    );
}
