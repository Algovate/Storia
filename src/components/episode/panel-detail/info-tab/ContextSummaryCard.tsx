import { Card, Badge, Input, CompactSelect } from "@/components/ui";
import { MapPin, Users, Package, HelpCircle, Edit } from "lucide-react";
import type { Panel, Character, EpisodeItem, SeriesItem } from "@/types/episode";
import Image from "next/image";
import { cn } from "@/lib/infra/utils";
import { useState, useMemo } from "react";

// =============================================================================
// Types
// =============================================================================

interface ContextSummaryCardProps {
    panel: Panel;
    characters?: Character[];
    episodeItems?: EpisodeItem[];
    seriesItems?: SeriesItem[];
    onPanelChange?: (field: string, value: string) => void;
    onItemsChange?: (itemIds: string[]) => void; // NEW: for multi-item selection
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
    type: string; // "Episode Item" | "Series Item"
}

// =============================================================================
// Utility Functions
// =============================================================================

const parseStringArray = (raw?: string | null): string[] => {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
    } catch { }
    return raw.split(/[\n,]/).map(item => item.trim()).filter(Boolean);
};

const serializeStringArray = (value: string): string => {
    const items = value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean);
    return items.length ? JSON.stringify(items) : "";
};

// =============================================================================
// Hooks
// =============================================================================

function useLocationInfo(panel: Panel): LocationInfo {
    return useMemo(() => {
        const scene = panel.scene;
        let name = scene?.setting || "未指定地点";
        let imageUrl = scene?.referenceImage?.imageUrl;
        let source = "Scene Setting";

        // Priority: episodeLocation.seriesLocation > episodeLocation
        if (!imageUrl && scene?.episodeLocation?.seriesLocation) {
            name = scene.episodeLocation.seriesLocation.name;
            imageUrl = scene.episodeLocation.seriesLocation.imageUrl || undefined;
            source = "Series Location";
        } else if (!imageUrl && scene?.episodeLocation) {
            name = scene.episodeLocation.name;
            imageUrl = scene.episodeLocation.imageUrl || undefined;
            source = "Episode Location";
        }

        return { name, imageUrl, source };
    }, [panel.scene]);
}

function useCharacterInfo(panel: Panel, characters: Character[]): CharacterInfo[] {
    return useMemo(() => {
        const charNames = parseStringArray(panel.charactersOnScreen);
        return charNames.map(name => {
            const match = characters.find(c => c.name === name);
            const refImage = match?.referenceImages?.find(r => r.imageType === 'portrait')?.imageUrl
                || match?.referenceImages?.[0]?.imageUrl;

            return {
                name,
                imageUrl: refImage,
                isMain: match?.isMain
            };
        });
    }, [panel.charactersOnScreen, characters]);
}

function useItemInfo(panel: Panel, episodeItems: EpisodeItem[], seriesItems: SeriesItem[]): ItemInfo[] {
    return useMemo(() => {
        const result: ItemInfo[] = [];

        // Priority 1: Use items array (many-to-many relationship)
        if (panel.items && panel.items.length > 0) {
            result.push(...panel.items.map(item => ({
                id: item.id,
                name: item.name,
                imageUrl: item.imageUrl || undefined,
                type: "Episode Item"
            })));
        }

        // Priority 2: Backward compatibility - seriesItemId as fallback
        if (result.length === 0 && panel.seriesItemId) {
            const item = seriesItems.find(i => i.id === panel.seriesItemId);
            if (item) {
                result.push({
                    id: item.id,
                    name: item.name,
                    imageUrl: item.imageUrl || undefined,
                    type: "Series Item"
                });
            }
        }

        // Priority 3: Backward compatibility - episodeItemId as fallback
        if (result.length === 0 && panel.episodeItemId) {
            const item = episodeItems.find(i => i.id === panel.episodeItemId);
            if (item) {
                result.push({
                    id: item.id,
                    name: item.name,
                    imageUrl: item.imageUrl || undefined,
                    type: "Episode Item"
                });
            }
        }

        return result;
    }, [panel.items, panel.episodeItemId, panel.seriesItemId, episodeItems, seriesItems]);
}

// =============================================================================
// Sub-Components
// =============================================================================

interface CardHeaderProps {
    editMode: boolean;
    onEditModeToggle: () => void;
    canEdit: boolean;
}

function CardHeader({ editMode, onEditModeToggle, canEdit }: CardHeaderProps) {
    return (
        <div className="flex items-center justify-between gap-1.5 mb-3">
            <div className="flex items-center gap-1.5">
                <HelpCircle className="h-3.5 w-3.5 text-primary" />
                <span className="text-xs font-medium text-foreground">当前上下文 (Context)</span>
            </div>
            {canEdit && (
                <button
                    onClick={onEditModeToggle}
                    className={cn(
                        "p-1 rounded hover:bg-muted transition-colors",
                        editMode && "bg-primary/10"
                    )}
                    title={editMode ? "退出编辑模式" : "编辑角色与物品"}
                >
                    <Edit className="h-3 w-3 text-muted-foreground" />
                </button>
            )}
        </div>
    );
}

interface LocationSectionProps {
    panel: Panel;
    location: LocationInfo;
}

function LocationSection({ panel, location }: LocationSectionProps) {
    const scene = panel.scene;

    return (
        <div className="flex items-start gap-2.5">
            <div className="mt-0.5 shrink-0">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <div className="flex-1 min-w-0">
                {/* Scene Header */}
                <div className="flex items-center gap-2 mb-1">
                    {scene && (
                        <Badge variant="outline" className="text-[10px] h-4 px-1 border-muted-foreground/40 text-muted-foreground">
                            Scene {scene.order}
                        </Badge>
                    )}
                    <div className="text-xs font-medium text-foreground truncate" title={location.name}>
                        {scene?.name ? `${scene.name} - ${location.name}` : location.name}
                    </div>
                </div>

                {/* Scene Details */}
                {scene && (
                    <div className="mb-2 space-y-1">
                        {scene.description && (
                            <p className="text-[10px] text-muted-foreground line-clamp-2" title={scene.description}>
                                <span className="font-medium text-foreground/80">剧情：</span>{scene.description}
                            </p>
                        )}
                        {scene.mood && (
                            <p className="text-[10px] text-muted-foreground line-clamp-1" title={scene.mood}>
                                <span className="font-medium text-foreground/80">氛围：</span>{scene.mood}
                            </p>
                        )}
                    </div>
                )}

                {/* Location Image */}
                {location.imageUrl ? (
                    <div className="relative w-full aspect-[16/9] rounded overflow-hidden border bg-muted">
                        <Image
                            src={location.imageUrl}
                            alt={location.name}
                            fill
                            className="object-cover"
                            sizes="200px"
                        />
                        <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-1.5 py-0.5">
                            <span className="text-[10px] text-white/90 truncate block">{location.source}</span>
                        </div>
                    </div>
                ) : (
                    <p className="text-[10px] text-muted-foreground italic">无参考图</p>
                )}
            </div>
        </div>
    );
}

interface CharacterAvatarProps {
    character: CharacterInfo;
}

function CharacterAvatar({ character }: CharacterAvatarProps) {
    return (
        <div className="flex flex-col items-center gap-1 max-w-[48px]">
            <div className={cn(
                "relative w-9 h-9 rounded-full overflow-hidden border bg-muted shrink-0",
                character.isMain && "ring-1 ring-primary ring-offset-1"
            )}>
                {character.imageUrl ? (
                    <Image
                        src={character.imageUrl}
                        alt={character.name}
                        fill
                        className="object-cover"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center bg-primary/10 text-[10px] text-primary font-medium">
                        {character.name.slice(0, 1)}
                    </div>
                )}
            </div>
            <span className="text-[9px] text-muted-foreground truncate w-full text-center" title={character.name}>
                {character.name}
            </span>
        </div>
    );
}

interface CharactersSectionProps {
    characters: CharacterInfo[];
}

function CharactersDisplaySection({ characters }: CharactersSectionProps) {
    if (characters.length === 0) return null;

    return (
        <div className="flex items-start gap-2.5">
            <div className="mt-1 shrink-0">
                <Users className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex flex-wrap gap-2">
                    {characters.map((char, idx) => (
                        <CharacterAvatar key={idx} character={char} />
                    ))}
                </div>
            </div>
        </div>
    );
}

interface CharactersEditSectionProps {
    panel: Panel;
    characters: Character[];
    onPanelChange: (field: string, value: string) => void;
}

function CharactersEditSection({ panel, characters, onPanelChange }: CharactersEditSectionProps) {
    const selectedNames = parseStringArray(panel.charactersOnScreen);

    const handleToggle = (charName: string, checked: boolean) => {
        const newNames = checked
            ? [...selectedNames, charName]
            : selectedNames.filter(name => name !== charName);
        onPanelChange("charactersOnScreen", serializeStringArray(newNames.join(", ")));
    };

    return (
        <div className="flex items-start gap-2.5">
            <div className="mt-2 shrink-0">
                <Users className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <div className="flex-1 space-y-2">
                <label className="text-xs font-medium text-muted-foreground">
                    出镜角色 (可多选)
                </label>

                {characters.length > 0 ? (
                    <div className="space-y-1 max-h-40 overflow-y-auto border rounded p-2 bg-muted/10">
                        {characters.map(char => {
                            const refImage = char.referenceImages?.find(r => r.imageType === 'portrait')?.imageUrl
                                || char.referenceImages?.[0]?.imageUrl;

                            return (
                                <label
                                    key={char.id}
                                    className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 px-1.5 py-1 rounded transition-colors"
                                >
                                    <input
                                        type="checkbox"
                                        checked={selectedNames.includes(char.name)}
                                        onChange={(e) => handleToggle(char.name, e.target.checked)}
                                        className="rounded w-3.5 h-3.5"
                                    />
                                    <div className={cn(
                                        "relative w-6 h-6 rounded-full overflow-hidden border bg-muted shrink-0",
                                        char.isMain && "ring-1 ring-primary"
                                    )}>
                                        {refImage ? (
                                            <Image
                                                src={refImage}
                                                alt={char.name}
                                                fill
                                                className="object-cover"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-primary/10 text-[9px] text-primary font-medium">
                                                {char.name.slice(0, 1)}
                                            </div>
                                        )}
                                    </div>
                                    <span className="text-xs flex-1">{char.name}</span>
                                    {char.isMain && (
                                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">
                                            主角
                                        </span>
                                    )}
                                </label>
                            );
                        })}
                    </div>
                ) : (
                    <p className="text-xs text-muted-foreground italic">暂无角色</p>
                )}

                {selectedNames.length > 0 && (
                    <div className="text-[10px] text-muted-foreground">
                        已选择 {selectedNames.length} 个角色
                    </div>
                )}
            </div>
        </div>
    );
}

interface ItemsDisplaySectionProps {
    items: ItemInfo[];
}

function ItemsDisplaySection({ items }: ItemsDisplaySectionProps) {
    if (items.length === 0) return null;

    return (
        <div className="flex items-start gap-2.5">
            <div className="mt-0.5 shrink-0">
                <Package className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex flex-wrap gap-2">
                    {items.map((item) => (
                        <div
                            key={item.id}
                            className="flex items-center gap-1.5 border rounded px-2 py-1 bg-muted/30"
                        >
                            {item.imageUrl && (
                                <div className="relative w-5 h-5 rounded overflow-hidden shrink-0">
                                    <Image
                                        src={item.imageUrl}
                                        alt={item.name}
                                        fill
                                        className="object-cover"
                                    />
                                </div>
                            )}
                            <span className="text-[10px] font-medium">{item.name}</span>
                            {item.type === "Series Item" && (
                                <span className="text-[9px] text-muted-foreground">[系列]</span>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

interface ItemsEditSectionProps {
    panel: Panel;
    episodeItems: EpisodeItem[];
    seriesItems: SeriesItem[];
    onItemsChange: (itemIds: string[]) => void;
}

function ItemsEditSection({ panel, episodeItems, seriesItems, onItemsChange }: ItemsEditSectionProps) {
    const selectedIds = panel.items?.map(i => i.id) || [];

    const handleToggle = (itemId: string, checked: boolean) => {
        const newIds = checked
            ? [...selectedIds, itemId]
            : selectedIds.filter(id => id !== itemId);
        onItemsChange(newIds);
    };

    return (
        <div className="flex items-start gap-2.5">
            <div className="mt-2 shrink-0">
                <Package className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <div className="flex-1 space-y-2">
                <label className="text-xs font-medium text-muted-foreground">
                    关联物品 (可多选)
                </label>

                {episodeItems.length > 0 ? (
                    <div className="space-y-1 max-h-40 overflow-y-auto border rounded p-2 bg-muted/10">
                        {episodeItems.map(item => (
                            <label
                                key={item.id}
                                className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 px-1.5 py-1 rounded transition-colors"
                            >
                                <input
                                    type="checkbox"
                                    checked={selectedIds.includes(item.id)}
                                    onChange={(e) => handleToggle(item.id, e.target.checked)}
                                    className="rounded w-3.5 h-3.5"
                                />
                                {item.imageUrl && (
                                    <div className="relative w-5 h-5 rounded overflow-hidden shrink-0">
                                        <Image
                                            src={item.imageUrl}
                                            alt={item.name}
                                            fill
                                            className="object-cover"
                                        />
                                    </div>
                                )}
                                <span className="text-xs flex-1">{item.name}</span>
                                {item.category && (
                                    <span className="text-[10px] text-muted-foreground">[
                                        {item.category}]</span>
                                )}
                            </label>
                        ))}
                    </div>
                ) : (
                    <p className="text-xs text-muted-foreground italic">暂无物品</p>
                )}

                {selectedIds.length > 0 && (
                    <div className="text-[10px] text-muted-foreground">
                        已选择 {selectedIds.length} 个物品
                    </div>
                )}
            </div>
        </div>
    );
}

// =============================================================================
// Main Component
// =============================================================================

export function ContextSummaryCard({
    panel,
    characters = [],
    episodeItems = [],
    seriesItems = [],
    onPanelChange,
    onItemsChange
}: ContextSummaryCardProps) {
    const [editMode, setEditMode] = useState(false);

    const location = useLocationInfo(panel);
    const matchedCharacters = useCharacterInfo(panel, characters);
    const activeItems = useItemInfo(panel, episodeItems, seriesItems);

    const hasCharactersOrItems = matchedCharacters.length > 0 || activeItems.length > 0 || editMode;
    const showCharactersSeparator = editMode && parseStringArray(panel.charactersOnScreen).length > 0;

    return (
        <Card className="border shadow-sm bg-muted/10">
            <div className="p-3">
                <CardHeader
                    editMode={editMode}
                    onEditModeToggle={() => setEditMode(!editMode)}
                    canEdit={!!onPanelChange}
                />

                <div className="space-y-3">
                    {/* Location Section */}
                    <LocationSection panel={panel} location={location} />

                    {/* Separator */}
                    {hasCharactersOrItems && <div className="h-px bg-border/50" />}

                    {/* Characters Section */}
                    {editMode && onPanelChange ? (
                        <CharactersEditSection
                            panel={panel}
                            characters={characters}
                            onPanelChange={onPanelChange}
                        />
                    ) : (
                        <CharactersDisplaySection characters={matchedCharacters} />
                    )}

                    {/* Item Section */}
                    {editMode && onItemsChange ? (
                        <>
                            {(matchedCharacters.length > 0 || showCharactersSeparator) && (
                                <div className="h-px bg-border/50" />
                            )}
                            <ItemsEditSection
                                panel={panel}
                                episodeItems={episodeItems}
                                seriesItems={seriesItems}
                                onItemsChange={onItemsChange}
                            />
                        </>
                    ) : activeItems.length > 0 ? (
                        <>
                            {matchedCharacters.length > 0 && <div className="h-px bg-border/50" />}
                            <ItemsDisplaySection items={activeItems} />
                        </>
                    ) : null}
                </div>
            </div>
        </Card>
    );
}
