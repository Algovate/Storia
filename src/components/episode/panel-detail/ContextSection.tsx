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
    Film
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

interface ContextSectionProps {
    panel: Panel;
    characters?: Character[];
    episodeItems?: EpisodeItem[];
    seriesItems?: SeriesItem[];
    onPanelChange?: (field: string, value: string) => void;
    // For updating items (many-to-many)
    onItemsChange?: (itemIds: string[]) => void;
    storySummary?: string | null;
}

interface LocationInfo {
    name: string;
    imageUrl?: string;
    source: string;
}

interface CharacterInfo {
    name: string;
    imageUrl?: string;
    isMain?: boolean;
}

interface ItemInfo {
    id: string;
    name: string;
    imageUrl?: string;
    type: string;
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
        } else if (scene?.episodeLocation?.seriesLocation?.imageUrl) {
            name = scene.episodeLocation.seriesLocation.name;
            imageUrl = scene.episodeLocation.seriesLocation.imageUrl;
            source = "系列地点";
        } else if (scene?.episodeLocation?.imageUrl) {
            name = scene.episodeLocation.name;
            imageUrl = scene.episodeLocation.imageUrl;
            source = "剧集地点";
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
                type: "Episode Item"
            })));
        }
        return result;
    }, [panel.items]);
}

// ---------------------------------------------------------------------------
// Sub-Components
// ---------------------------------------------------------------------------

function CompactCharacterAvatars({ characters }: { characters: CharacterInfo[] }) {
    if (characters.length === 0) return <span className="text-xs text-muted-foreground italic">无角色</span>;

    return (
        <div className="flex items-center -space-x-1.5">
            {characters.slice(0, 3).map((char, i) => (
                <div key={i} className="relative w-5 h-5 rounded-full ring-1 ring-background bg-muted overflow-hidden" title={char.name}>
                    {char.imageUrl ? (
                        <Image src={char.imageUrl} alt={char.name} fill className="object-cover" />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-[8px] font-medium text-muted-foreground uppercase">
                            {char.name.slice(0, 1)}
                        </div>
                    )}
                </div>
            ))}
            {characters.length > 3 && (
                <div className="relative z-10 w-5 h-5 rounded-full ring-1 ring-background bg-muted flex items-center justify-center text-[8px] font-medium text-muted-foreground">
                    +{characters.length - 3}
                </div>
            )}
        </div>
    );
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
    storySummary
}: ContextSectionProps) {
    const [expanded, setExpanded] = useState(false);
    const [editMode, setEditMode] = useState(false);

    const location = useLocationInfo(panel);
    const matchedCharacters = useCharacterInfo(panel, characters);
    const activeItems = useItemInfo(panel);
    const scene = panel.scene;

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
        <div className="border-b border-border/60 bg-muted/10">
            {/* Header / Summarized View */}
            <div
                className={cn(
                    "flex flex-col gap-2 px-3 py-2 cursor-pointer hover:bg-muted/20 transition-colors select-none",
                    expanded && "pb-0 hover:bg-transparent cursor-default"
                )}
                onClick={() => !expanded && setExpanded(true)}
            >
                <div className="flex items-start justify-between gap-2">
                    {/* Left: Summary */}
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                            {/* Scene Badge */}
                            {scene && (
                                <Badge variant="outline" className="h-4 px-1 text-[9px] rounded-sm font-normal text-muted-foreground border-border/60">
                                    Sc {scene.order}
                                </Badge>
                            )}
                            {/* Location */}
                            <div className="flex items-center gap-1.5 min-w-0 text-xs font-medium text-foreground">
                                <span className="truncate">{scene?.name ? `${scene.name} - ${location.name}` : location.name}</span>
                            </div>
                        </div>

                        {/* Secondary Info Line (Emotion, Rhythm, or Char count if collapsed) */}
                        {!expanded && (
                            <div className="flex items-center gap-3 text-xs text-muted-foreground overflow-hidden">
                                {panel.emotion && (
                                    <div className="flex items-center gap-1 shrink-0">
                                        <Heart className="h-3 w-3 text-pink-500/70" />
                                        <span className="text-[10px]">{EMOTIONS.find(e => e.value === panel.emotion)?.label || panel.emotion}</span>
                                    </div>
                                )}
                                {panel.rhythmTag && (
                                    <div className="flex items-center gap-1 shrink-0">
                                        <Gauge className="h-3 w-3 text-blue-500/70" />
                                        <span className="text-[10px]">{RHYTHM_TAGS.find(r => r.value === panel.rhythmTag)?.label || panel.rhythmTag}</span>
                                    </div>
                                )}
                                <div className="h-3 w-px bg-border/50 shrink-0" />
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <Users className="h-3 w-3" />
                                    <CompactCharacterAvatars characters={matchedCharacters} />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right: Toggle Button */}
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 shrink-0 -mr-1"
                        onClick={(e) => {
                            e.stopPropagation();
                            setExpanded(!expanded);
                        }}
                    >
                        {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </Button>
                </div>
            </div>

            {/* Expanded Content */}
            {expanded && (
                <div className="px-3 pb-3 space-y-4 animate-in fade-in zoom-in-95 duration-200">

                    {/* 1. Scene Info (Description & Location Image) */}
                    <div className="grid grid-cols-[1fr_80px] gap-3 pt-2">
                        <div className="space-y-2">
                            {/* Tags Row */}
                            <div className="flex flex-wrap gap-2">
                                {panel.emotion && (
                                    <Badge variant="secondary" className="h-5 px-1.5 text-[10px] font-normal text-pink-700 bg-pink-50 dark:bg-pink-900/20 dark:text-pink-300 border-pink-200/50">
                                        <Heart className="h-3 w-3 mr-1" />
                                        {EMOTIONS.find(e => e.value === panel.emotion)?.label || panel.emotion}
                                    </Badge>
                                )}
                                {panel.rhythmTag && (
                                    <Badge variant="secondary" className="h-5 px-1.5 text-[10px] font-normal text-blue-700 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-300 border-blue-200/50">
                                        <Gauge className="h-3 w-3 mr-1" />
                                        {RHYTHM_TAGS.find(r => r.value === panel.rhythmTag)?.label || panel.rhythmTag}
                                    </Badge>
                                )}
                                {scene?.mood && (
                                    <Badge variant="secondary" className="h-5 px-1.5 text-[10px] gap-1 font-normal bg-muted border-border/50">
                                        <Film className="h-3 w-3" />
                                        {scene.mood}
                                    </Badge>
                                )}
                            </div>

                            {/* Scene Description */}
                            {scene?.description && (
                                <div className="text-xs text-muted-foreground leading-relaxed">
                                    <span className="font-medium text-foreground/80">剧情：</span>
                                    {scene.description}
                                </div>
                            )}
                        </div>

                        {/* Location Image Thumbnail */}
                        {location.imageUrl ? (
                            <div className="relative aspect-video rounded-md overflow-hidden bg-muted border border-border/50 group">
                                <Image
                                    src={location.imageUrl}
                                    alt={location.name}
                                    fill
                                    className="object-cover"
                                />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-1">
                                    <span className="text-[8px] text-white text-center leading-tight">
                                        {location.source}
                                    </span>
                                </div>
                            </div>
                        ) : (
                            <div className="aspect-video rounded-md bg-muted/40 border border-border/50 flex items-center justify-center">
                                <MapPin className="h-4 w-4 text-muted-foreground/30" />
                            </div>
                        )}
                    </div>

                    <div className="h-px bg-border/40" />

                    {/* 2. Resources (Characters & Items) */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                关联资源
                            </span>
                            {onPanelChange && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className={cn("h-5 px-2 text-[10px]", editMode && "bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary")}
                                    onClick={() => setEditMode(!editMode)}
                                >
                                    <Edit className="h-3 w-3 mr-1" />
                                    {editMode ? "完成" : "编辑"}
                                </Button>
                            )}
                        </div>

                        {/* Characters List */}
                        <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Users className="h-3.5 w-3.5" />
                                <span>角色</span>
                            </div>

                            {editMode ? (
                                <div className="space-y-2">
                                    {characters.map(char => {
                                        const isSelected = selectedCharNames.includes(char.name);
                                        const hasForms = char.forms && char.forms.length > 0;
                                        const selectedForm = characterForms[char.name];

                                        return (
                                            <div key={char.id} className="space-y-1.5">
                                                <label className="flex items-center gap-2 cursor-pointer p-1.5 rounded hover:bg-muted/50 border border-transparent hover:border-border/40 transition-all">
                                                    <input
                                                        type="checkbox"
                                                        className="w-3.5 h-3.5 rounded border-input"
                                                        checked={isSelected}
                                                        onChange={(e) => handleCharToggle(char.name, e.target.checked)}
                                                    />
                                                    <span className="text-xs truncate">{char.name}</span>
                                                </label>
                                                {isSelected && hasForms && (
                                                    <div className="ml-6 mt-1">
                                                        <select
                                                            value={selectedForm || ""}
                                                            onChange={(e) => handleFormChange(char.name, e.target.value || null)}
                                                            className="w-full h-7 rounded-md border border-input bg-background px-2 text-xs focus:ring-2 focus:ring-primary/20"
                                                        >
                                                            <option value="">默认形态</option>
                                                            {char.forms!.map(f => (
                                                                <option key={f.id} value={f.name}>
                                                                    {f.name}{char.defaultFormId === f.id ? " (默认)" : ""}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                    {characters.length === 0 && <span className="text-xs text-muted-foreground italic pl-1">无可用角色</span>}
                                </div>
                            ) : (
                                <div className="flex flex-wrap gap-2 pl-5">
                                    {matchedCharacters.length > 0 ? matchedCharacters.map((char, i) => {
                                        const charObj = characters.find(c => c.name === char.name);
                                        const formName = characterForms[char.name];
                                        const form = charObj?.forms?.find(f => f.name === formName);
                                        const displayName = formName && form
                                            ? `${char.name} (${formName})`
                                            : char.name;

                                        return (
                                            <Badge key={i} variant="secondary" className="pl-1 pr-2 py-0.5 h-6 gap-1.5 bg-background border border-border/60">
                                                <div className="relative w-4 h-4 rounded-full overflow-hidden bg-primary/10 border border-primary/20 flex-shrink-0 flex items-center justify-center">
                                                    {char.imageUrl ? (
                                                        <Image src={char.imageUrl} alt={char.name} fill className="object-cover" />
                                                    ) : (
                                                        <span className="text-[8px] font-bold uppercase text-primary/80">{char.name[0]}</span>
                                                    )}
                                                </div>
                                                <span className="font-normal text-xs truncate">{displayName}</span>
                                            </Badge>
                                        );
                                    }) : (
                                        <span className="text-xs text-muted-foreground italic">本镜头无出镜角色</span>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Items List */}
                        <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Package className="h-3.5 w-3.5" />
                                <span>物品</span>
                            </div>

                            {editMode ? (
                                <div className="grid grid-cols-2 gap-2">
                                    {episodeItems.map(item => (
                                        <label key={item.id} className="flex items-center gap-2 cursor-pointer p-1.5 rounded hover:bg-muted/50 border border-transparent hover:border-border/40 transition-all">
                                            <input
                                                type="checkbox"
                                                className="w-3.5 h-3.5 rounded border-input"
                                                checked={selectedItemIds.includes(item.id)}
                                                onChange={(e) => handleItemToggle(item.id, e.target.checked)}
                                            />
                                            <span className="text-xs truncate">{item.name}</span>
                                        </label>
                                    ))}
                                    {episodeItems.length === 0 && <span className="text-xs text-muted-foreground italic pl-1">无可用物品</span>}
                                </div>
                            ) : (
                                <div className="flex flex-wrap gap-2 pl-5">
                                    {activeItems.length > 0 ? activeItems.map((item, i) => (
                                        <Badge key={i} variant="outline" className="text-[10px] font-normal text-muted-foreground bg-muted/20">
                                            {item.name}
                                        </Badge>
                                    )) : (
                                        <span className="text-xs text-muted-foreground italic">无关联物品</span>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* 3. Story Summary (Optional) */}
                    {storySummary && (
                        <>
                            <div className="h-px bg-border/40" />
                            <div className="space-y-1">
                                <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                    <Info className="h-3 w-3" />
                                    <span>故事背景</span>
                                </div>
                                <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                                    {storySummary}
                                </p>
                            </div>
                        </>
                    )}

                    {/* 4. Traceability (Optional) */}
                    {onPanelChange && (
                        <>
                            <div className="h-px bg-border/40" />
                            <div className="space-y-2">
                                <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                    <LinkIcon className="h-3 w-3" />
                                    <span>来源与理由</span>
                                </div>
                                <TraceabilitySection panel={panel} onPanelChange={onPanelChange} />
                            </div>
                        </>
                    )}

                </div>
            )}
        </div>
    );
}
