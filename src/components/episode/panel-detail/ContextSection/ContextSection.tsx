"use client";

import { useState } from "react";
import { BookOpen, MapPin, Users, Settings2, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/infra/utils";

import type { Panel, Character, EpisodeItem, SeriesItem } from "@/types/episode";

// New Hooks & Components
import { useLocationInfo, useCharacterInfo, useItemInfo } from "./hooks/useContextHelpers";
import { usePanelContext } from "./hooks/usePanelContext";
import { ContextLocation } from "./components/ContextLocation";
import { ContextCharacters } from "./components/ContextCharacters";
import { ContextItems } from "./components/ContextItems";
import { ContextStory } from "./components/ContextStory";

export interface ContextSectionProps {
    panel: Panel;
    characters?: Character[];
    episodeItems?: EpisodeItem[];
    seriesItems?: SeriesItem[];
    onPanelChange: (field: string, value: string) => void;
    onItemsChange: (items: any[]) => void;
    storySummary?: string | null;
    onInspectCharacter?: (characterId: string) => void;
    onInspectItem?: (itemId: string) => void;
}

export function ContextSection({
    panel,
    characters = [],
    episodeItems = [],
    seriesItems = [],
    onPanelChange,
    onItemsChange,
    storySummary,
    onInspectCharacter,
    onInspectItem
}: ContextSectionProps) {
    const [expanded, setExpanded] = useState(true); // Default to expanded to show key info
    const [showDetails, setShowDetails] = useState(false); // For secondary info
    const [editMode, setEditMode] = useState(false);

    // Context Helpers
    const location = useLocationInfo(panel);
    const matchedCharacters = useCharacterInfo(panel, characters);
    const activeItems = useItemInfo(panel);

    // Derived state for the collapsed header summary
    const characterCount = matchedCharacters.length;
    const locationName = location.name;

    // Orchestrator Logic
    const {
        selectedCharNames,
        selectedItemIds,
        characterForms,
        handleCharToggle,
        handleFormChange,
        handleItemToggle
    } = usePanelContext({ panel, onPanelChange, onItemsChange });

    return (
        <div className="border-b border-border/60 bg-background">
            <div
                className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => setExpanded(!expanded)}
            >
                <div className="flex items-center gap-2 overflow-hidden">
                    <BookOpen className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span className="text-xs font-semibold text-foreground/90 shrink-0">上下文</span>
                    {!expanded && (
                        <>
                            <div className="h-3 w-px bg-border/60 mx-1" />
                            <div className="flex items-center gap-3 text-xs text-muted-foreground truncate">
                                <span className="flex items-center gap-1">
                                    <MapPin className="h-3 w-3" />
                                    {locationName}
                                </span>
                                {characterCount > 0 && (
                                    <span className="flex items-center gap-1">
                                        <Users className="h-3 w-3" />
                                        {characterCount}
                                    </span>
                                )}
                            </div>
                        </>
                    )}
                </div>
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setEditMode(!editMode);
                        }}
                        className={cn(
                            "h-6 w-6 rounded-sm flex items-center justify-center transition-colors mr-1",
                            editMode ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"
                        )}
                        title="管理资源"
                    >
                        <Settings2 className="h-3.5 w-3.5" />
                    </button>
                    {expanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                </div>
            </div>

            {expanded && (
                <div className="px-4 pb-4 pt-1 space-y-5 animate-in slide-in-from-top-1 duration-200">
                    {/* 1. SCENE / LOCATION context (Top Priority) */}
                    <ContextLocation location={location} />

                    {/* 2. CHARACTERS (Visual List) */}
                    <ContextCharacters
                        characters={characters}
                        matchedCharacters={matchedCharacters}
                        selectedCharNames={selectedCharNames}
                        characterForms={characterForms}
                        editMode={editMode}
                        onToggleChar={handleCharToggle}
                        onFormChange={handleFormChange}
                        onInspectCharacter={onInspectCharacter}
                    />

                    {/* 3. ITEMS (Tags) */}
                    <ContextItems
                        episodeItems={episodeItems}
                        activeItems={activeItems}
                        selectedItemIds={selectedItemIds}
                        editMode={editMode}
                        onToggleItem={handleItemToggle}
                        onInspectItem={onInspectItem}
                    />

                    {/* 4. DETAILS (Collapsible Metadata) */}
                    <div className="pt-2 border-t border-border/40">
                        <button
                            type="button"
                            onClick={() => setShowDetails(!showDetails)}
                            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors mb-2"
                        >
                            {showDetails ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                            <span className="font-medium">{showDetails ? "隐藏详情" : "显示详情"}</span>
                        </button>

                        {showDetails && (
                            <ContextStory panel={panel} storySummary={storySummary} />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
