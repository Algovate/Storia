"use client";

import { useState } from "react";
import { BookOpen, MapPin, Users, Settings2, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/infra/utils";

import type { Panel, Character, EpisodeItem, SeriesItem } from "@/types/episode";
import {
    Textarea,
    HoverCard,
    HoverCardContent,
    HoverCardTrigger,
} from "@/components/ui";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/config/constants";
import { CAMERA_ANGLES } from "@/lib/config/camera";

// New Hooks & Components
import { useLocationInfo, useCharacterInfo, useItemInfo } from "./hooks/useContextHelpers";
import { usePanelContext } from "./hooks/usePanelContext";
import { ContextLocation } from "./components/ContextLocation";
import { ContextCharacters } from "./components/ContextCharacters";
import { ContextItems } from "./components/ContextItems";

export interface ContextSectionProps {
    panel: Panel;
    characters?: Character[];
    episodeItems?: EpisodeItem[];
    seriesItems?: SeriesItem[];
    onPanelChange: (field: string, value: string) => void;
    onItemsChange: (items: any[]) => void;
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
    onInspectCharacter,
    onInspectItem
}: ContextSectionProps) {
    const [expanded, setExpanded] = useState(false); // Default to collapsed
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
        <div className={cn("border-b border-border/40", expanded ? "bg-background" : "bg-transparent")}>
            <div
                className={cn(
                    "flex items-center justify-between cursor-pointer transition-colors group",
                    expanded ? "px-3 py-2 hover:bg-muted/30" : "px-3 py-1 hover:bg-muted/20"
                )}
                onClick={() => setExpanded(!expanded)}
            >
                <div className="flex items-center gap-1.5 overflow-hidden">
                    <BookOpen className={cn(
                        "shrink-0 transition-colors",
                        expanded ? "h-4 w-4 text-emerald-500" : "h-3 w-3 text-emerald-400/70"
                    )} />
                    <span className={cn(
                        "font-medium shrink-0 transition-colors",
                        expanded ? "text-xs text-foreground/90" : "text-[10px] text-muted-foreground/60"
                    )}>上下文</span>
                    {!expanded && (
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground/50 truncate ml-1">
                            {locationName && (
                                <span className="flex items-center gap-0.5">
                                    <MapPin className="h-2.5 w-2.5" />
                                    {locationName}
                                </span>
                            )}
                            {characterCount > 0 && (
                                <span className="flex items-center gap-0.5">
                                    <Users className="h-2.5 w-2.5" />
                                    {characterCount}
                                </span>
                            )}
                        </div>
                    )}
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {expanded && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setEditMode(!editMode);
                            }}
                            className={cn(
                                "h-5 w-5 rounded-sm flex items-center justify-center transition-colors mr-0.5",
                                editMode ? "bg-primary/10 text-primary opacity-100" : "text-muted-foreground hover:bg-muted"
                            )}
                            title="管理资源"
                        >
                            <Settings2 className="h-3 w-3" />
                        </button>
                    )}
                    {expanded
                        ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                        : <ChevronRight className="h-3 w-3 text-muted-foreground/40" />
                    }
                </div>
            </div>

            {expanded && (
                <div className="px-4 pb-4 pt-1 space-y-5 animate-in slide-in-from-top-1 duration-200">
                    <div className="flex gap-6 overflow-x-auto scrollbar-hide pb-2">
                        {/* 1. SCENE / LOCATION context (Top Priority) */}
                        <div className="shrink-0 w-[140px] flex flex-col">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1.5">
                                    <MapPin className="h-3 w-3" />
                                    场景
                                </span>
                            </div>
                            <ContextLocation location={location} />
                        </div>

                        {/* 2. CHARACTERS (Visual List) */}
                        <div className="shrink-0 flex flex-col">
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
                        </div>

                        {/* 3. ITEMS (Tags) */}
                        <div className="shrink-0 flex flex-col">
                            <ContextItems
                                episodeItems={episodeItems}
                                activeItems={activeItems}
                                selectedItemIds={selectedItemIds}
                                editMode={editMode}
                                onToggleItem={handleItemToggle}
                                onInspectItem={onInspectItem}
                            />
                        </div>
                    </div>

                    {/* 4. GENERAL ATTRIBUTES & ACTION (Merged row & textarea) */}
                    <div className="pt-3 border-t border-border/40 space-y-3">
                        {/* Compact 1-Row Attributes */}
                        <div className="flex items-center gap-3 overflow-x-auto scrollbar-hide">
                            <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] tracking-wide text-muted-foreground">景别</span>
                                <select
                                    value={panel.cameraType || ""}
                                    onChange={(e) => onPanelChange("cameraType", e.target.value)}
                                    className="h-6 text-[10px] w-[68px] bg-muted/30 border border-input/50 rounded-sm focus:ring-1 focus:ring-primary/20 text-foreground px-1 truncate"
                                >
                                    <option value="">自动</option>
                                    {CAMERA_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] tracking-wide text-muted-foreground">角度</span>
                                <select
                                    value={panel.cameraAngle || ""}
                                    onChange={(e) => onPanelChange("cameraAngle", e.target.value)}
                                    className="h-6 text-[10px] w-[72px] bg-muted/30 border border-input/50 rounded-sm focus:ring-1 focus:ring-primary/20 text-foreground px-1 truncate"
                                >
                                    <option value="">自动</option>
                                    {CAMERA_ANGLES.map(a => <option key={a.value} value={a.value}>{a.icon} {a.label}</option>)}
                                </select>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] tracking-wide text-muted-foreground">情感</span>
                                <select
                                    value={panel.emotion || ""}
                                    onChange={(e) => onPanelChange("emotion", e.target.value)}
                                    className="h-6 text-[10px] w-[72px] bg-muted/30 border border-input/50 rounded-sm focus:ring-1 focus:ring-primary/20 text-foreground px-1 truncate"
                                >
                                    <option value="">自动</option>
                                    {EMOTIONS.map(e => <option key={e.value} value={e.value}>{e.emoji} {e.label}</option>)}
                                </select>
                            </div>

                            {/* Scene Mood */}
                            {panel.scene?.mood && (
                                <div className="flex items-center gap-1.5 ml-2 border-l border-border pl-3 shrink-0">
                                    <span className="text-[10px] tracking-wide text-muted-foreground">氛围</span>
                                    <span className="text-[10px] text-foreground/80 font-medium bg-muted/30 px-2 py-1 rounded-sm border border-border/40">
                                        {panel.scene.mood}
                                    </span>
                                </div>
                            )}

                            {/* Hoverable Scene Description */}
                            {panel.scene?.description && (
                                <div className="flex items-center ml-1 shrink-0">
                                    <HoverCard openDelay={200} closeDelay={100}>
                                        <HoverCardTrigger asChild>
                                            <button className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground/90 transition-colors bg-muted/30 hover:bg-muted/50 px-2 py-1 rounded-sm border border-border/40 cursor-help">
                                                <BookOpen className="h-3 w-3" />
                                                剧情描述
                                            </button>
                                        </HoverCardTrigger>
                                        <HoverCardContent side="top" align="start" className="w-[320px] p-3 shadow-lg">
                                            <div className="space-y-2">
                                                <p className="text-[10px] uppercase font-semibold text-muted-foreground">剧情描述</p>
                                                <p className="text-xs text-foreground/90 leading-relaxed font-sans">
                                                    {panel.scene.description}
                                                </p>
                                            </div>
                                        </HoverCardContent>
                                    </HoverCard>
                                </div>
                            )}
                        </div>

                        {/* Action Description */}
                        <div className="relative">
                            <Textarea
                                value={panel.action || ""}
                                onChange={(e) => onPanelChange("action", e.target.value)}
                                placeholder="添加具体的动作、表情和分镜表现细节..."
                                className="min-h-[72px] text-xs text-foreground bg-background border-input/60 focus:ring-1 focus:ring-primary/20 transition-all shadow-sm resize-none py-2"
                            />
                            <div className="absolute bottom-2 right-2 text-[10px] text-muted-foreground bg-background/80 px-1 rounded">
                                {(panel.action || "").length} 字
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
