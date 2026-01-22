"use client";

import { useState, useEffect } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { LocationLibrary } from "./LocationLibrary";
import { SeriesLocationLibrary } from "./SeriesLocationLibrary";
import { ItemLibrary } from "./ItemLibrary";
import { SeriesItemLibrary } from "./SeriesItemLibrary";
import { SeriesCharacterLibrary } from "./SeriesCharacterLibrary";
import { EditResourceDialog } from "./EditResourceDialog";
import type { EpisodeLocation, SeriesLocation, EpisodeItem, SeriesItem, SeriesCharacter, Character, InspectableItem } from "@/types/episode";
import { CharacterGrid } from "../CharacterGrid";
import type { useCharacters } from "@/hooks/useCharacters";
import { useSeriesLocations } from "@/hooks/useSeriesLocations";
import { useSeriesItems } from "@/hooks/useSeriesItems";
import { useSeriesCharacters } from "@/hooks/useSeriesCharacters";
import { useToast } from "@/components/ui";
import { ResourceSidebar, ResourceCategory } from "./ResourceSidebar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ResourceInspector } from "./ResourceInspector";
import { ImageLightbox, LightboxImage } from "@/components/common/ImageLightbox";
import { DryRunDialog, type DryRunResult } from "@/components/common/DryRunDialog";

interface ResourceLibraryDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    episodeId: string;
    seriesId: string | null;
    characters: ReturnType<typeof useCharacters>;
    items: EpisodeItem[];
    locations: EpisodeLocation[];
    onAddLocation: (name: string, description: string, imageUrl?: string, seriesLocationId?: string, imageFile?: File) => Promise<EpisodeLocation>;
    onAddItem: (name: string, description?: string, category?: string, imageUrl?: string, imageFile?: File) => Promise<EpisodeItem | void>;
    onUpdateLocation: (id: string, updates: Partial<EpisodeLocation>) => Promise<EpisodeLocation>;
    onUpdateItem: (id: string, updates: Partial<EpisodeItem>) => Promise<EpisodeItem | void>;
    onRefreshLocations?: () => void;
    onRefreshItems?: () => void;
    onDeleteLocation: (locationId: string) => Promise<void>;
    onDeleteItem: (itemId: string) => Promise<void>;
    highlightId?: string | null;
    highlightCharacterId?: string | null;
    highlightItemId?: string | null;
}

export function ResourceLibraryDialog({
    isOpen,
    onOpenChange,
    episodeId,
    seriesId,
    characters,
    items,
    locations,
    onAddLocation,
    onAddItem,
    onUpdateLocation,
    onUpdateItem,
    onRefreshLocations,
    onRefreshItems,
    onDeleteLocation,
    onDeleteItem,
    highlightId,
    highlightCharacterId,
    highlightItemId
}: ResourceLibraryDialogProps) {
    const { seriesLocations, isLoading: isSeriesLoading, refresh: refreshSeries } = useSeriesLocations({ seriesId: seriesId || "" });
    const { seriesItems, isLoading: isSeriesItemsLoading, refresh: refreshSeriesItems } = useSeriesItems({ seriesId: seriesId || "" });
    const { seriesCharacters, isLoading: isSeriesCharactersLoading, refresh: refreshSeriesCharacters } = useSeriesCharacters({ seriesId: seriesId || "" });
    const toast = useToast();

    // State
    const [selectedCategory, setSelectedCategory] = useState<ResourceCategory>(seriesId ? "series-locations" : "episode-locations");
    const [selectedItem, setSelectedItem] = useState<InspectableItem | null>(null);

    // Auto-select item when highlightId changes
    useEffect(() => {
        if (highlightId) {
            const loc = locations.find(l => l.id === highlightId);
            if (loc) {
                setSelectedCategory("episode-locations");
                setSelectedItem({ ...loc, type: "episode-location" });
            }
        } else if (highlightCharacterId) {
            const char = characters.characters.find(c => c.id === highlightCharacterId);
            if (char) {
                setSelectedCategory("episode-characters");
                setSelectedItem({ ...char, type: "episode-character" });
            }
        } else if (highlightItemId) {
            const item = items.find(i => i.id === highlightItemId);
            if (item) {
                setSelectedCategory("episode-items");
                setSelectedItem({ ...item, type: "episode-item" });
            }
        }
    }, [highlightId, highlightCharacterId, highlightItemId, locations, characters.characters, items]);
    const [editingResource, setEditingResource] = useState<InspectableItem | null>(null);

    // Confirmation State
    const [confirmation, setConfirmation] = useState<{
        title: string;
        message: string;
        action: () => Promise<void>;
        variant?: "default" | "destructive";
    } | null>(null);
    const [isConfirmLoading, setIsConfirmLoading] = useState(false);
    const [isPromoting, setIsPromoting] = useState(false);

    // Lightbox State
    const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);

    // Dry Run State
    const [isDryRunOpen, setIsDryRunOpen] = useState(false);
    const [isDryRunLoading, setIsDryRunLoading] = useState(false);
    const [dryRunData, setDryRunData] = useState<DryRunResult | null>(null);
    const [dryRunCharacterId, setDryRunCharacterId] = useState<string | null>(null);

    const handleResourceImageClick = (item: { name: string, imageUrl?: string | null }) => {
        if (item.imageUrl) {
            setLightboxImage({
                src: item.imageUrl,
                alt: item.name,
                title: item.name
            });
        }
    };

    const handleCharacterDryRun = async (characterId: string, appearanceData?: { appearance?: string; clothing?: string; colors?: string; characterName?: string; improvementNote?: string }) => {
        const character = characters.characters.find(c => c.id === characterId);
        if (!character) {
            toast.error("角色不存在");
            return;
        }

        setIsDryRunOpen(true);
        setIsDryRunLoading(true);
        setDryRunCharacterId(characterId);
        setDryRunData(null);

        try {
            const requestBody: { appearance?: string; clothing?: string; colors?: string; characterName?: string; improvementNote?: string; dryRun?: boolean } = {
                dryRun: true,
            };

            if (appearanceData) {
                if (appearanceData.appearance !== undefined) requestBody.appearance = appearanceData.appearance;
                if (appearanceData.clothing !== undefined) requestBody.clothing = appearanceData.clothing;
                if (appearanceData.colors !== undefined) requestBody.colors = appearanceData.colors;
                if (appearanceData.characterName !== undefined) requestBody.characterName = appearanceData.characterName;
                if (appearanceData.improvementNote !== undefined) requestBody.improvementNote = appearanceData.improvementNote;
            } else {
                requestBody.appearance = character.appearance;
                requestBody.clothing = character.clothing;
                requestBody.colors = character.colors;
                requestBody.characterName = character.name;
            }

            const res = await fetch(`/api/episodes/${episodeId}/characters/${characterId}/reference`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "预览失败");
            }

            const data = await res.json();
            setDryRunData(data);
        } catch (error) {
            console.error("Dry run error:", error);
            setDryRunData({ error: (error as Error).message });
            toast.error("预览失败: " + (error as Error).message);
        } finally {
            setIsDryRunLoading(false);
        }
    };

    const handleCharacterRealRun = async (dryRunDataResult: DryRunResult) => {
        if (!dryRunCharacterId) return;

        setIsDryRunOpen(false);
        await characters.handleGenerateReference(dryRunCharacterId);
        setDryRunCharacterId(null);
    };

    const handleCharacterImageClick = (charId: string) => {
        const char = characters.characters.find(c => c.id === charId);
        if (!char?.referenceImages?.length) return;

        // Logic matching CharacterCard to find display image
        const displayImage = [...char.referenceImages]
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

        if (displayImage?.imageUrl) {
            setLightboxImage({
                src: displayImage.imageUrl,
                alt: char.name,
                title: char.name
            });
        }
    };

    // Type guard for resources that have an image URL
    const hasImageUrl = (item: InspectableItem | null): item is InspectableItem & { imageUrl: string | null } => {
        if (!item) return false;
        return "imageUrl" in item;
    };

    const handleUseSeriesLocation = async (seriesLoc: SeriesLocation) => {
        try {
            await onAddLocation(
                seriesLoc.name,
                seriesLoc.description || "",
                seriesLoc.imageUrl || undefined,
                seriesLoc.id
            );
            toast.success(`已引入地点「${seriesLoc.name}」`);
            // Switch to local view to show it? Or just stay.
        } catch (error) {
            // Error managed by onAddLocation
        }
    };

    const handleUseSeriesItem = async (seriesItem: SeriesItem) => {
        try {
            if (onAddItem) {
                await onAddItem(seriesItem.name, seriesItem.description || "", undefined, seriesItem.imageUrl || undefined);
                toast.success(`已引入物品「${seriesItem.name}」`);
            }
        } catch (error) {
            // Error managed by onAddItem
        }
    };

    const handleUseSeriesCharacter = async (seriesCharacter: SeriesCharacter) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}/characters/use-series-character`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ seriesCharacterId: seriesCharacter.id }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || data.message || "引入失败");
            }

            const newCharacter = await res.json();

            // Update characters list
            if (newCharacter && newCharacter.id) {
                // Check if character already exists in the list
                const exists = characters.characters.some(c => c.id === newCharacter.id);
                if (!exists) {
                    // Add new character to the list
                    characters.setCharacters(prev => [...prev, newCharacter]);
                } else {
                    // Update existing character (in case it was just linked)
                    characters.setCharacters(prev =>
                        prev.map(c => c.id === newCharacter.id ? { ...c, ...newCharacter } : c)
                    );
                }
            }

            toast.success(`已引入角色「${seriesCharacter.name}」`);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "引入角色失败");
        }
    };

    const handleUseItem = (item: InspectableItem) => {
        if (item.type === "series-location") {
            handleUseSeriesLocation(item as SeriesLocation);
        } else if (item.type === "series-item") {
            handleUseSeriesItem(item as SeriesItem);
        } else if (item.type === "series-character") {
            handleUseSeriesCharacter(item as SeriesCharacter);
        }
    };

    const handleEdit = (item: InspectableItem) => {
        setEditingResource(item);
    };



    const handlePushEpisodeLocation = async (item: InspectableItem) => {
        if (!seriesId || item.type !== "episode-location") return;
        const episodeLocation = item as EpisodeLocation;

        setConfirmation({
            title: "确认同步",
            message: `确定要将地点「${episodeLocation.name}」的变更同步到系列地点吗？这将覆盖系列地点的当前信息。`,
            action: async () => {
                setIsPromoting(true); // Reuse promoting state for loading
                try {
                    const res = await fetch(`/api/series/${seriesId}/locations/push`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ episodeLocationId: episodeLocation.id }),
                    });

                    if (!res.ok) {
                        const data = await res.json();
                        throw new Error(data.error || "同步失败");
                    }

                    // Refresh
                    await refreshSeries();
                    toast.success("已同步更新到系列地点");
                } catch (err) {
                    toast.error(err instanceof Error ? err.message : "同步失败");
                } finally {
                    setIsPromoting(false);
                }
            }
        });
    };

    const handlePushEpisodeItem = async (item: InspectableItem) => {
        if (!seriesId || item.type !== "episode-item") return;
        const episodeItem = item as EpisodeItem;

        setConfirmation({
            title: "确认同步",
            message: `确定要将物品「${episodeItem.name}」的变更同步到系列物品吗？这将覆盖系列物品的当前信息。`,
            action: async () => {
                setIsPromoting(true);
                try {
                    const res = await fetch(`/api/series/${seriesId}/items/push`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ episodeItemId: episodeItem.id }),
                    });

                    if (!res.ok) {
                        const data = await res.json();
                        throw new Error(data.error || "同步失败");
                    }

                    // Refresh
                    await refreshSeriesItems();
                    toast.success("已同步更新到系列物品");
                } catch (err) {
                    toast.error(err instanceof Error ? err.message : "同步失败");
                } finally {
                    setIsPromoting(false);
                }
            }
        });
    };



    const handleDeleteResource = async (item: InspectableItem) => {
        if (!confirm(`确定要删除「${item.name}」吗？此操作无法撤销。`)) return;

        try {
            if (item.type === "episode-location") {
                if (onDeleteLocation) {
                    await onDeleteLocation(item.id);
                } else {
                    toast.error("不支持删除此类型资源");
                }
            } else if (item.type === "episode-item") {
                if (onDeleteItem) {
                    await onDeleteItem(item.id);
                } else {
                    toast.error("不支持删除此类型资源");
                }
            } else if (item.type === "episode-character") {
                if (characters.handleDeleteCharacter) {
                    await characters.handleDeleteCharacter(item.id);
                } else {
                    toast.error("不支持删除此类型资源");
                }
            } else if (item.type === "series-location") {
                const res = await fetch(`/api/series/${seriesId}/locations/${item.id}`, { method: "DELETE" });
                if (!res.ok) throw new Error("删除失败");
                await refreshSeries();
                toast.success("系列地点已删除");
            } else if (item.type === "series-item") {
                const res = await fetch(`/api/series/${seriesId}/items/${item.id}`, { method: "DELETE" });
                if (!res.ok) throw new Error("删除失败");
                await refreshSeriesItems();
                toast.success("系列物品已删除");
            } else if (item.type === "series-character") {
                const res = await fetch(`/api/series/${seriesId}/characters/${item.id}`, { method: "DELETE" });
                if (!res.ok) throw new Error("删除失败");
                await refreshSeriesCharacters();
                toast.success("系列角色已删除");
            }

            setSelectedItem(null);
        } catch (error) {
            console.error("Delete failed:", error);
            toast.error("删除失败");
        }
    };

    const handlePromoteEpisodeLocation = async (item: InspectableItem) => {
        if (item.type !== "episode-location" || !seriesId) return;

        const episodeLocation = item as EpisodeLocation;

        // Check if already linked
        if (episodeLocation.seriesLocationId) {
            toast.error("该地点已关联到系列地点，无需提升");
            return;
        }

        // Confirm with user
        setConfirmation({
            title: "确认提升",
            message: `确定要将地点「${episodeLocation.name}」提升到系列级别吗？`,
            action: async () => {
                setIsPromoting(true);
                try {
                    const res = await fetch(`/api/series/${seriesId}/locations/promote-episode-location`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ episodeLocationId: episodeLocation.id }),
                    });

                    if (!res.ok) {
                        const data = await res.json();
                        const errorMessage = data.error || data.message || "提升失败";
                        throw new Error(errorMessage);
                    }

                    const result = await res.json();

                    // Update the episode location via parent component to refresh the list
                    await onUpdateLocation(episodeLocation.id, {
                        seriesLocationId: result.seriesLocation.id,
                    });

                    // Update selected item to reflect the new association
                    if (selectedItem?.id === episodeLocation.id) {
                        setSelectedItem((prev: InspectableItem | null) => prev ? {
                            ...prev,
                            seriesLocationId: result.seriesLocation.id,
                        } as InspectableItem : null);
                    }

                    // Refresh series locations list
                    await refreshSeries();

                    toast.success(`地点「${episodeLocation.name}」已提升到系列`);
                } catch (err) {
                    const errorMessage = err instanceof Error ? err.message : "提升失败";
                    toast.error(errorMessage);
                    console.error("Failed to promote episode location:", err);
                } finally {
                    setIsPromoting(false);
                }
            }
        });
    };

    const handlePromoteEpisodeItem = async (item: InspectableItem) => {
        if (item.type !== "episode-item" || !seriesId) return;

        const episodeItem = item as EpisodeItem;


        // Confirm with user
        setConfirmation({
            title: "确认提升",
            message: `确定要将物品「${episodeItem.name}」提升到系列级别吗？`,
            action: async () => {
                setIsPromoting(true);
                try {
                    const res = await fetch(`/api/episodes/${episodeId}/items/${episodeItem.id}/promote`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                    });

                    if (!res.ok) {
                        const data = await res.json();
                        const errorMessage = data.error || data.message || "提升失败";
                        throw new Error(errorMessage);
                    }

                    const result = await res.json();

                    // Update the episode item via parent component to refresh the list
                    if (onUpdateItem) {
                        await onUpdateItem(episodeItem.id, {});
                    }

                    // Update selected item to reflect the new association
                    if (selectedItem?.id === episodeItem.id) {
                        setSelectedItem((prev: InspectableItem | null) => prev ? { ...prev } as InspectableItem : null);
                    }

                    // Refresh series items list
                    await refreshSeriesItems();

                    toast.success(`物品「${episodeItem.name}」已提升到系列`);
                } catch (err) {
                    const errorMessage = err instanceof Error ? err.message : "提升失败";
                    toast.error(errorMessage);
                    console.error("Failed to promote episode item:", err);
                } finally {
                    setIsPromoting(false);
                }
            }
        });
    };

    const handlePromoteEpisodeCharacter = async (item: InspectableItem) => {
        if (item.type !== "episode-character" || !seriesId) return;

        const episodeCharacter = item as Character;

        // Check if already linked
        if (episodeCharacter.seriesCharacterId) {
            toast.error("该角色已关联到系列角色，无需提升");
            return;
        }

        // Confirm with user
        setConfirmation({
            title: "确认提升",
            message: `确定要将角色「${episodeCharacter.name}」提升到系列级别吗？`,
            action: async () => {
                setIsPromoting(true);
                try {
                    const res = await fetch(`/api/series/${seriesId}/characters/promote`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ characterId: episodeCharacter.id }),
                    });

                    if (!res.ok) {
                        const data = await res.json();
                        const errorMessage = data.error || data.message || "提升失败";
                        throw new Error(errorMessage);
                    }

                    const result = await res.json();

                    // Update characters list
                    characters.setCharacters(prev =>
                        prev.map(c => c.id === episodeCharacter.id
                            ? { ...c, seriesCharacterId: result.seriesCharacter.id }
                            : c
                        )
                    );

                    // Update selected item
                    if (selectedItem?.id === episodeCharacter.id) {
                        setSelectedItem((prev: InspectableItem | null) => prev ? {
                            ...prev,
                            seriesCharacterId: result.seriesCharacter.id,
                        } as InspectableItem : null);
                    }

                    await refreshSeriesCharacters();
                    toast.success(`角色「${episodeCharacter.name}」已提升到系列`);
                } catch (err) {
                    const errorMessage = err instanceof Error ? err.message : "提升失败";
                    toast.error(errorMessage);
                } finally {
                    setIsPromoting(false);
                }
            }
        });
    };

    const handlePushEpisodeCharacter = async (item: InspectableItem) => {
        if (item.type !== "episode-character" || !seriesId) return;

        const episodeCharacter = item as Character;

        if (!episodeCharacter.seriesCharacterId) return;

        // Warning dialog
        setConfirmation({
            title: "确认更新",
            message: `⚠️ 警告：这将使用当前角色的数据覆盖系列角色「${episodeCharacter.name}」的所有属性！\n\n此操作会影响该系列下的所有其他集。确定要继续吗？`,
            variant: "destructive",
            action: async () => {
                setIsPromoting(true);
                try {
                    const res = await fetch(`/api/series/${seriesId}/characters/push`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ episodeCharacterId: episodeCharacter.id }),
                    });

                    if (!res.ok) {
                        const data = await res.json();
                        const errorMessage = data.error || data.message || "更新失败";
                        throw new Error(errorMessage);
                    }

                    await refreshSeriesCharacters();
                    toast.success(`系列角色「${episodeCharacter.name}」已更新`);
                } catch (err) {
                    const errorMessage = err instanceof Error ? err.message : "更新失败";
                    toast.error(errorMessage);
                } finally {
                    setIsPromoting(false);
                }
            }
        });
    };

    // Prepare content for each view
    // We wrap item selection logic here to adapt the specific component callbacks to our generic inspector
    const renderContent = () => {
        switch (selectedCategory) {
            case "series-locations":
                return (
                    <SeriesLocationLibrary
                        seriesLocations={seriesLocations}
                        episodeLocations={locations}
                        onUseLocation={handleUseSeriesLocation}
                        isLoading={isSeriesLoading}
                        // In a real refactor we would pass onSelect here. 
                        // For now we might need to click the card vs the action button.
                        // Assuming we'll click the card body for selection.
                        onSelect={(loc) => setSelectedItem({ ...loc, type: "series-location" })}
                        selectedId={selectedItem?.id}
                    />
                );
            case "episode-locations":
                return (
                    <LocationLibrary
                        locations={locations}
                        onAddLocation={onAddLocation}
                        onUpdateLocation={onUpdateLocation}
                        onRefresh={onRefreshLocations}
                        onSelect={(loc) => setSelectedItem({ ...loc, type: "episode-location" })}
                        selectedId={selectedItem?.id}
                        episodeId={episodeId}
                        onImageClick={handleResourceImageClick}
                        onEditLocation={(loc) => handleEdit({ ...loc, type: "episode-location" })}
                    />
                );
            case "series-characters":
                return (
                    <SeriesCharacterLibrary
                        seriesCharacters={seriesCharacters}
                        episodeCharacters={characters.characters}
                        onUseCharacter={handleUseSeriesCharacter}
                        isLoading={isSeriesCharactersLoading}
                        onSelect={(char) => setSelectedItem({ ...char, type: "series-character" })}
                        selectedId={selectedItem?.id}
                    />
                );
            case "episode-characters":
                // We need to verify if CharacterGrid supports onSelect or refactor it
                // For now, let's wrap it lightly
                return (
                    <div className="p-6 h-full overflow-y-auto">
                        <CharacterGrid
                            characters={characters.characters}
                            generatingId={characters.generatingRef}
                            isBatchGenerating={characters.isBatchGenerating}
                            onGenerate={characters.handleGenerateReference}
                            onDryRun={handleCharacterDryRun}
                            onConfirm={characters.handleConfirmReference}
                            onBatchGenerate={characters.handleBatchGenerate}
                            onBatchConfirm={characters.handleBatchConfirm}
                            onCharacterUpdate={characters.handleCharacterUpdate}
                            onRevertToConfirmed={characters.handleRevertToConfirmed}
                            onAddCharacter={() => characters.handleAddCharacter()}
                            onSelect={(char) => setSelectedItem({ ...char, type: "episode-character" })}

                            selectedId={selectedItem?.id}
                            onImageClick={handleCharacterImageClick}
                        />
                    </div>
                );
            case "series-items":
                return (
                    <SeriesItemLibrary
                        seriesItems={seriesItems}
                        episodeItems={items}
                        onUseItem={handleUseSeriesItem}
                        isLoading={isSeriesItemsLoading}
                        onSelect={(item) => setSelectedItem({ ...item, type: "series-item" })}
                        selectedId={selectedItem?.id}
                    />
                );
            case "episode-items":
                return (
                    <ItemLibrary
                        items={items}
                        onAddItem={onAddItem}
                        onUpdateItem={onUpdateItem}
                        onRefresh={onRefreshItems}
                        onSelect={(item) => setSelectedItem({ ...item, type: "episode-item" })}
                        selectedId={selectedItem?.id}
                        episodeId={episodeId}
                        onImageClick={handleResourceImageClick}
                    />
                );
            default:
                return null;
        }
    };

    return (

        <Dialog
            open={isOpen}
            onOpenChange={onOpenChange}
            className="max-w-7xl w-[95vw] h-[90vh] flex flex-row p-0 gap-0 overflow-hidden border-none sm:rounded-xl"
        >
            {/* 1. Navigation Sidebar */}
            <ResourceSidebar
                selectedCategory={selectedCategory}
                onSelectCategory={(cat) => {
                    setSelectedCategory(cat);
                    setSelectedItem(null); // Clear selection on category switch
                }}
                seriesId={seriesId}
            />

            {/* 2. Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 bg-background/50 relative">
                {/* Optional Breadcrumb/Header here if needed */}
                <div className="flex-1 overflow-hidden relative">
                    {renderContent()}
                </div>
            </div>

            {/* 3. Inspector Panel */}
            <ResourceInspector
                item={selectedItem}
                seriesId={seriesId}
                onUse={handleUseItem}
                onEdit={handleEdit}
                onDelete={handleDeleteResource}
                onPromote={(item) => {
                    if (item.type === "episode-location") {
                        handlePromoteEpisodeLocation(item);
                    } else if (item.type === "episode-item") {
                        handlePromoteEpisodeItem(item);
                    } else if (item.type === "episode-character") {
                        handlePromoteEpisodeCharacter(item);
                    }
                }}
                onPush={(item) => {
                    if (item.type === "episode-character") {
                        handlePushEpisodeCharacter(item);
                    } else if (item.type === "episode-item") {
                        handlePushEpisodeItem(item);
                    } else if (item.type === "episode-location") {
                        handlePushEpisodeLocation(item);
                    }
                }}

                isPromoting={isPromoting}
            />

            {/* Edit Resource Dialog */}
            <EditResourceDialog
                isOpen={!!editingResource}
                onClose={() => setEditingResource(null)}
                editingResource={editingResource}
                episodeId={episodeId}
                seriesId={seriesId}
                onUpdateLocation={onUpdateLocation}
                onUpdateItem={onUpdateItem}
                characters={characters}
                onResourceUpdated={(updatedItem) => {
                    if (selectedItem?.id === updatedItem.id) {
                        setSelectedItem((prev) => prev ? { ...prev, ...updatedItem } as InspectableItem : null);
                    }
                }}
            />

            {confirmation && (
                <ConfirmDialog
                    open={!!confirmation}
                    onClose={() => !isPromoting && setConfirmation(null)}
                    onConfirm={async () => {
                        await confirmation.action();
                        setConfirmation(null);
                    }}
                    title={confirmation.title}
                    message={confirmation.message}
                    isLoading={isPromoting}
                />
            )}

            {/* Image Lightbox */}
            <ImageLightbox
                image={lightboxImage}
                onClose={() => setLightboxImage(null)}
            />

            {/* Dry Run Dialog */}
            <DryRunDialog
                open={isDryRunOpen}
                onOpenChange={setIsDryRunOpen}
                data={dryRunData}
                isLoading={isDryRunLoading}
                onRun={handleCharacterRealRun}
            />
        </Dialog>
    );

}
