"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import {
    MapPin,
    Users,
    Package,
    ChevronDown,
    ChevronRight,
    Edit,
    Info,
    Heart,
    Gauge,
    Link as LinkIcon,
    Film,
    BookOpen,
    Settings2
} from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import { parseStringArray } from "./utils";
import { EMOTIONS } from "@/lib/config/constants";
import { RHYTHM_TAGS } from "@/lib/config/rhythm";
import { TraceabilitySection } from "./sections/TraceabilitySection";
import type { Panel, Character, EpisodeItem, SeriesItem } from "@/types/episode";
import { getSceneLocationDisplay } from "@/lib/scene/utils";
import { parseCharacterForms } from "@/lib/characters/forms";

// ---------------------------------------------------------------------------
// Types - Adapted from ContextSummaryCard
// ---------------------------------------------------------------------------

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

interface LocationInfo {
    name: string;
    imageUrl?: string;
    source: string;
}

interface CharacterInfo {
    id?: string;
    name: string;
    imageUrl?: string;
    isMain?: boolean;
}

interface ItemInfo {
    id: string;
    name: string;
    imageUrl?: string;
    type: "Episode Item" | "Series Item";
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const serializeStringArray = (value: string): string => {
    const items = value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean);
    return items.length ? JSON.stringify(items) : "";
};

function useLocationInfo(panel: Panel): LocationInfo {
    return useMemo(() => {
        const scene = panel.scene;
        let name = getSceneLocationDisplay(scene) || "未指定地点";
        let imageUrl: string | undefined;
        let source = "Scene Setting";

        if (scene?.referenceImage?.imageUrl) {
            imageUrl = scene.referenceImage.imageUrl;
            source = "场景氛围图";
        } else if (scene?.episodeLocation?.imageUrl) {
            name = scene.episodeLocation.name;
            imageUrl = scene.episodeLocation.imageUrl;
            source = "剧集地点";
        } else if (scene?.episodeLocation?.seriesLocation?.imageUrl) {
            name = scene.episodeLocation.seriesLocation.name;
            imageUrl = scene.episodeLocation.seriesLocation.imageUrl;
            source = "系列地点";
        }

        return { name, imageUrl: imageUrl || undefined, source };
    }, [panel.scene]);
}

function useCharacterInfo(panel: Panel, characters: Character[]): CharacterInfo[] {
    return useMemo(() => {
        const charNames = parseStringArray(panel.charactersOnScreen);
        return charNames.map(name => {
            const match = characters.find(c => c.name === name);
            const form = match?.defaultForm;

            // Direct field access with priority: Face > ThreeView > Others
            const refImage = form?.faceSheetImageUrl
                || form?.threeViewImageUrl
                || form?.outfitDesignImageUrl
                || form?.actionPoseImageUrl
                || form?.itemDesignImageUrl
                || null;

            return {
                id: match?.id,
                name,
                imageUrl: refImage || undefined,
                isMain: match?.isMain
            };
        });
    }, [panel.charactersOnScreen, characters]);
}

function useItemInfo(panel: Panel): ItemInfo[] {
    return useMemo(() => {
        const result: ItemInfo[] = [];
        if (panel.items && panel.items.length > 0) {
            result.push(...panel.items.map(item => ({
                id: item.id,
                name: item.name,
                imageUrl: item.imageUrl || undefined,
                type: "Episode Item" as const
            })));
        }
        return result;
    }, [panel.items]);
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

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

    const location = useLocationInfo(panel);
    const matchedCharacters = useCharacterInfo(panel, characters);
    const activeItems = useItemInfo(panel);
    const scene = panel.scene;

    // Derived state for the collapsed header summary
    const characterCount = matchedCharacters.length;
    const locationName = location.name;

    const selectedCharNames = parseStringArray(panel.charactersOnScreen);
    const selectedItemIds = panel.items?.map(i => i.id) || [];

    // Parse character forms mapping from characterConstraints
    const characterForms = useMemo(() => {
        return parseCharacterForms(panel.characterConstraints) || {};
    }, [panel.characterConstraints]);

    // Handlers
    const handleCharToggle = (charName: string, checked: boolean) => {
        const newNames = checked
            ? [...selectedCharNames, charName]
            : selectedCharNames.filter(name => name !== charName);
        onPanelChange?.("charactersOnScreen", serializeStringArray(newNames.join(", ")));
    };

    const handleFormChange = (charName: string, formName: string | null) => {
        const currentConstraints = panel.characterConstraints
            ? (() => {
                try {
                    return JSON.parse(panel.characterConstraints || "{}");
                } catch {
                    return {};
                }
            })()
            : {};

        const newCharacterForms = { ...characterForms };
        if (formName) {
            newCharacterForms[charName] = formName;
        } else {
            delete newCharacterForms[charName];
        }

        const updatedConstraints = {
            ...currentConstraints,
            characterForms: Object.keys(newCharacterForms).length > 0 ? newCharacterForms : undefined,
        };

        // Remove characterForms if empty
        if (Object.keys(newCharacterForms).length === 0) {
            delete updatedConstraints.characterForms;
        }

        onPanelChange?.("characterConstraints", JSON.stringify(updatedConstraints));
    };

    const handleItemToggle = (itemId: string, checked: boolean) => {
        const newIds = checked
            ? [...selectedItemIds, itemId]
            : selectedItemIds.filter(id => id !== itemId);
        onItemsChange?.(newIds);
    };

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
                    <div className="relative group rounded-md overflow-hidden border border-border/40 bg-muted/20">
                        {/* Background Image / Placeholder */}
                        <div className="h-24 w-full relative bg-muted/30 flex items-center justify-center overflow-hidden">
                            {location.imageUrl ? (
                                <Image
                                    src={location.imageUrl}
                                    alt={location.name}
                                    fill
                                    className="object-cover opacity-80 group-hover:scale-105 transition-transform duration-500"
                                />
                            ) : (
                                <MapPin className="h-8 w-8 text-muted-foreground/20" />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent" />

                            {/* Overlay Text */}
                            <div className="absolute bottom-2 left-3 right-3">
                                <div className="flex items-center gap-1.5 text-xs font-medium text-foreground/80 mb-0.5">
                                    <MapPin className="h-3.5 w-3.5 text-emerald-500" />
                                    <span>{location.source}</span>
                                </div>
                                <div className="text-sm font-bold text-foreground truncate pl-5">
                                    {location.name}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 2. CHARACTERS (Visual List) */}
                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1.5">
                                <Users className="h-3 w-3" />
                                角色
                            </span>
                        </div>

                        {editMode ? (
                            <div className="space-y-1 bg-muted/30 p-2 rounded-md border border-border/40">
                                <div className="text-[10px] font-medium text-muted-foreground mb-1">选择角色</div>
                                {characters.map(char => {
                                    const isSelected = selectedCharNames.includes(char.name);
                                    const hasForms = char.forms && char.forms.length > 0;
                                    const selectedForm = characterForms[char.name];

                                    return (
                                        <div key={char.id} className="space-y-1">
                                            <label className="flex items-center gap-2 cursor-pointer p-1 rounded hover:bg-muted/50">
                                                <input
                                                    type="checkbox"
                                                    className="w-3.5 h-3.5 rounded border-input"
                                                    checked={isSelected}
                                                    onChange={(e) => handleCharToggle(char.name, e.target.checked)}
                                                />
                                                <span className="text-xs">{char.name}</span>
                                            </label>
                                            {isSelected && hasForms && (
                                                <div className="pl-6">
                                                    <select
                                                        value={selectedForm || ""}
                                                        onChange={(e) => handleFormChange(char.name, e.target.value || null)}
                                                        className="w-full h-6 text-[10px] rounded border border-input bg-background px-1"
                                                    >
                                                        <option value="">默认形态</option>
                                                        {char.forms!.map(f => (
                                                            <option key={f.id} value={f.name}>
                                                                {f.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                                {characters.length === 0 && <div className="text-[10px] text-muted-foreground italic">无可用角色</div>}
                            </div>
                        ) : (
                            <div className="flex flex-wrap gap-2">
                                {matchedCharacters.length > 0 ? (
                                    matchedCharacters.map((char, i) => (
                                        <div
                                            key={i}
                                            className={cn(
                                                "flex items-center gap-2 pr-3 pl-1 py-1 rounded-full border bg-background/50 transition-all",
                                                char.isMain ? "border-emerald-500/30 bg-emerald-500/5" : "border-border/50",
                                                !!char.id && "cursor-pointer hover:bg-muted hover:border-border"
                                            )}
                                            onClick={() => char.id && onInspectCharacter?.(char.id)}
                                        >
                                            <div className="relative h-6 w-6 rounded-full overflow-hidden bg-muted flex items-center justify-center shrink-0 border border-border/20">
                                                {char.imageUrl ? (
                                                    <Image src={char.imageUrl} alt={char.name} fill className="object-cover" />
                                                ) : (
                                                    <span className="text-[9px] font-bold text-muted-foreground">
                                                        {char.name.charAt(0)}
                                                    </span>
                                                )}
                                            </div>
                                            <span className="text-xs font-medium text-foreground/90">{char.name}</span>
                                        </div>
                                    ))
                                ) : (
                                    <div className="text-xs text-muted-foreground italic pl-1">未指定角色</div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* 3. ITEMS (Tags) */}
                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1.5">
                                <Package className="h-3 w-3" />
                                物品
                            </span>
                        </div>

                        {editMode ? (
                            <div className="space-y-1 bg-muted/30 p-2 rounded-md border border-border/40 mt-2">
                                <div className="text-[10px] font-medium text-muted-foreground mb-1">选择物品</div>
                                {episodeItems.map(item => (
                                    <label key={item.id} className="flex items-center gap-2 cursor-pointer p-1 rounded hover:bg-muted/50">
                                        <input
                                            type="checkbox"
                                            className="w-3.5 h-3.5 rounded border-input"
                                            checked={selectedItemIds.includes(item.id)}
                                            onChange={(e) => handleItemToggle(item.id, e.target.checked)}
                                        />
                                        <span className="text-xs">{item.name}</span>
                                    </label>
                                ))}
                                {episodeItems.length === 0 && <div className="text-[10px] text-muted-foreground italic">无可用物品</div>}
                            </div>
                        ) : (
                            <div className="flex flex-wrap gap-2">
                                {activeItems.length > 0 ? (
                                    activeItems.map((item) => (
                                        <Badge
                                            key={item.id}
                                            variant="secondary"
                                            className={cn(
                                                "pl-1.5 pr-2 py-1 h-auto text-xs font-normal gap-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700",
                                                "transition-colors",
                                                onInspectItem && "cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
                                            )}
                                            onClick={() => onInspectItem?.(item.id)}
                                        >
                                            {item.imageUrl ? (
                                                <div className="relative h-4 w-4 rounded-sm overflow-hidden bg-white dark:bg-black/20">
                                                    <Image src={item.imageUrl} alt={item.name} fill className="object-cover" />
                                                </div>
                                            ) : (
                                                <Package className="h-3.5 w-3.5 opacity-50" />
                                            )}
                                            {item.name}
                                        </Badge>
                                    ))
                                ) : (
                                    <div className="text-xs text-muted-foreground italic pl-1">无物品</div>
                                )}
                            </div>
                        )}
                    </div>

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
                            <div className="space-y-4 pl-1 animate-in slide-in-from-top-1 duration-200">
                                {/* Emotion & Rhythm */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">情绪</div>
                                        <div className="flex items-center gap-2 min-h-[24px]">
                                            {panel.emotion ? (
                                                <Badge variant="outline" className="text-xs font-normal bg-background/50">
                                                    {panel.emotion}
                                                </Badge>
                                            ) : (
                                                <span className="text-xs text-muted-foreground/50">-</span>
                                            )}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">节奏</div>
                                        <div className="flex items-center gap-2 min-h-[24px]">
                                            {panel.rhythmTag ? (
                                                <Badge variant="outline" className="text-xs font-normal bg-background/50">
                                                    {panel.rhythmTag}
                                                </Badge>
                                            ) : (
                                                <span className="text-xs text-muted-foreground/50">-</span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Mood Description */}
                                {scene?.mood && (
                                    <div>
                                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">氛围</div>
                                        <p className="text-xs text-muted-foreground leading-relaxed bg-muted/20 p-2 rounded-md">
                                            {scene.mood}
                                        </p>
                                    </div>
                                )}

                                {/* Scene Description */}
                                {scene?.description && (
                                    <div>
                                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">剧情描述</div>
                                        <p className="text-xs text-foreground/80 leading-relaxed">
                                            {scene.description}
                                        </p>
                                    </div>
                                )}

                                {/* Story Summary */}
                                {storySummary && (
                                    <div>
                                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">故事背景</div>
                                        <div className="text-xs text-muted-foreground leading-relaxed bg-muted/20 p-2 rounded-md max-h-24 overflow-y-auto custom-scrollbar">
                                            {storySummary}
                                        </div>
                                    </div>
                                )}

                                {/* Traceability (Source) */}
                                {(scene?.evidenceRefs || scene?.sceneReason || scene?.evidenceNote) && (
                                    <div>
                                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1">
                                            <LinkIcon className="h-3 w-3" />
                                            来源追溯
                                        </div>
                                        <div className="space-y-2">
                                            {scene.evidenceRefs && (
                                                <div className="text-xs bg-amber-500/5 border border-amber-500/10 rounded-md p-2">
                                                    <span className="text-[10px] text-amber-600/70 block mb-0.5 font-medium uppercase">参考</span>
                                                    <span className="text-amber-900/70 dark:text-amber-100/70 block leading-relaxed">
                                                        {parseStringArray(scene.evidenceRefs).join(' ')}
                                                    </span>
                                                </div>
                                            )}
                                            {scene.evidenceNote && (
                                                <div className="text-xs text-muted-foreground">
                                                    <span className="text-[10px] opacity-70 block mb-0.5">备注</span>
                                                    {scene.evidenceNote}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
