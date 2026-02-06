import { useState } from "react";
import { useToast } from "@/components/ui";
import type {
    EpisodeLocation,
    EpisodeItem,
    Character,
    SeriesLocation,
    SeriesItem,
    SeriesCharacter,
    InspectableItem
} from "@/types/episode";
import type { useCharacters } from "@/hooks/useCharacters";

interface UseResourceOperationsProps {
    episodeId: string;
    seriesId: string | null;
    characters: ReturnType<typeof useCharacters>;
    onAddLocation: (name: string, description: string, imageUrl?: string, seriesLocationId?: string) => Promise<EpisodeLocation>;
    onAddItem: (name: string, description?: string, category?: string, imageUrl?: string) => Promise<EpisodeItem | void>;
    onUpdateLocation: (id: string, updates: Partial<EpisodeLocation>) => Promise<EpisodeLocation>;
    onUpdateItem: (id: string, updates: Partial<EpisodeItem>) => Promise<EpisodeItem | void>;
    onDeleteLocation: (locationId: string) => Promise<void>;
    onDeleteItem: (itemId: string) => Promise<void>;
    refreshSeries: () => Promise<void>;
    refreshSeriesItems: () => Promise<void>;
    refreshSeriesCharacters: () => Promise<void>;
    onSelectionChange?: (item: InspectableItem | null) => void;
    selectedItem?: InspectableItem | null;
}

export function useResourceOperations({
    episodeId,
    seriesId,
    characters,
    onAddLocation,
    onAddItem,
    onUpdateLocation,
    onUpdateItem,
    onDeleteLocation,
    onDeleteItem,
    refreshSeries,
    refreshSeriesItems,
    refreshSeriesCharacters,
    onSelectionChange,
    selectedItem
}: UseResourceOperationsProps) {
    const toast = useToast();
    const [isPromoting, setIsOperationLoading] = useState(false);

    // Confirmation State
    const [confirmation, setConfirmation] = useState<{
        title: string;
        message: string;
        action: () => Promise<void>;
        variant?: "default" | "destructive";
    } | null>(null);

    // =========================================================================
    // IMPORT (Series -> Episode)
    // =========================================================================

    const handleUseSeriesLocation = async (seriesLoc: SeriesLocation) => {
        try {
            await onAddLocation(
                seriesLoc.name,
                seriesLoc.description || "",
                seriesLoc.imageUrl || undefined,
                seriesLoc.id
            );
            toast.success(`已引入地点「${seriesLoc.name}」`);
        } catch (error) {
            // Error managed by onAddLocation or parent
            console.error(error);
        }
    };

    const handleUseSeriesItem = async (seriesItem: SeriesItem) => {
        try {
            await onAddItem(seriesItem.name, seriesItem.description || "", undefined, seriesItem.imageUrl || undefined);
            toast.success(`已引入物品「${seriesItem.name}」`);
        } catch (error) {
            console.error(error);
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

            // Store updates in state via the hook
            if (newCharacter && newCharacter.id) {
                const exists = characters.characters.some(c => c.id === newCharacter.id);
                if (!exists) {
                    characters.setCharacters(prev => [...prev, newCharacter]);
                } else {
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

    // =========================================================================
    // DELETE
    // =========================================================================

    const handleDeleteResource = async (item: InspectableItem) => {
        setConfirmation({
            title: "确认删除",
            message: `确定要删除「${item.name}」吗？此操作无法撤销。`,
            variant: "destructive",
            action: async () => {
                setIsOperationLoading(true);
                try {
                    if (item.type === "episode-location") {
                        await onDeleteLocation(item.id);
                    } else if (item.type === "episode-item") {
                        await onDeleteItem(item.id);
                    } else if (item.type === "episode-character") {
                        if (characters.handleDeleteCharacter) {
                            await characters.handleDeleteCharacter(item.id);
                        } else {
                            toast.error("不支持删除此类型资源");
                            return;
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

                    if (onSelectionChange) onSelectionChange(null);
                } catch (error) {
                    console.error("Delete failed:", error);
                    toast.error("删除失败");
                } finally {
                    setIsOperationLoading(false);
                }
            }
        });
    };

    // =========================================================================
    // PROMOTE (Episode -> Series)
    // =========================================================================

    const handlePromoteEpisodeLocation = async (item: InspectableItem) => {
        if (item.type !== "episode-location" || !seriesId) return;
        const episodeLocation = item as EpisodeLocation;

        if (episodeLocation.seriesLocationId) {
            toast.error("该地点已关联到系列地点，无需提升");
            return;
        }

        setConfirmation({
            title: "确认提升",
            message: `确定要将地点「${episodeLocation.name}」提升到系列级别吗？`,
            action: async () => {
                setIsOperationLoading(true);
                try {
                    const res = await fetch(`/api/series/${seriesId}/locations/promote-episode-location`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ episodeLocationId: episodeLocation.id }),
                    });

                    if (!res.ok) {
                        const data = await res.json();
                        throw new Error(data.error || data.message || "提升失败");
                    }

                    const result = await res.json();

                    await onUpdateLocation(episodeLocation.id, {
                        seriesLocationId: result.seriesLocation.id,
                    });

                    // Update selected item reference
                    if (selectedItem?.id === episodeLocation.id && onSelectionChange) {
                        onSelectionChange({
                            ...selectedItem,
                            seriesLocationId: result.seriesLocation.id,
                        } as EpisodeLocation & { type: "episode-location" });
                    }

                    await refreshSeries();
                    toast.success(`地点「${episodeLocation.name}」已提升到系列`);
                } catch (err) {
                    toast.error(err instanceof Error ? err.message : "提升失败");
                } finally {
                    setIsOperationLoading(false);
                }
            }
        });
    };

    const handlePromoteEpisodeItem = async (item: InspectableItem) => {
        if (item.type !== "episode-item" || !seriesId) return;
        const episodeItem = item as EpisodeItem;

        setConfirmation({
            title: "确认提升",
            message: `确定要将物品「${episodeItem.name}」提升到系列级别吗？`,
            action: async () => {
                setIsOperationLoading(true);
                try {
                    const res = await fetch(`/api/episodes/${episodeId}/items/${episodeItem.id}/promote`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                    });

                    if (!res.ok) {
                        const data = await res.json();
                        throw new Error(data.error || data.message || "提升失败");
                    }

                    await onUpdateItem(episodeItem.id, {});

                    // Update selected item reference (refresh if needed)
                    if (selectedItem?.id === episodeItem.id && onSelectionChange) {
                        onSelectionChange({ ...selectedItem }); // Trigger re-select if possible, or just stay
                    }

                    await refreshSeriesItems();
                    toast.success(`物品「${episodeItem.name}」已提升到系列`);
                } catch (err) {
                    toast.error(err instanceof Error ? err.message : "提升失败");
                } finally {
                    setIsOperationLoading(false);
                }
            }
        });
    };

    const handlePromoteEpisodeCharacter = async (item: InspectableItem) => {
        if (item.type !== "episode-character" || !seriesId) return;
        const episodeCharacter = item as Character;

        if (episodeCharacter.seriesCharacterId) {
            toast.error("该角色已关联到系列角色，无需提升");
            return;
        }

        setConfirmation({
            title: "确认提升",
            message: `确定要将角色「${episodeCharacter.name}」提升到系列级别吗？`,
            action: async () => {
                setIsOperationLoading(true);
                try {
                    const res = await fetch(`/api/series/${seriesId}/characters/promote`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ characterId: episodeCharacter.id }),
                    });

                    if (!res.ok) {
                        const data = await res.json();
                        throw new Error(data.error || data.message || "提升失败");
                    }

                    const result = await res.json();

                    characters.setCharacters(prev =>
                        prev.map(c => c.id === episodeCharacter.id
                            ? { ...c, seriesCharacterId: result.seriesCharacter.id }
                            : c
                        )
                    );

                    if (selectedItem?.id === episodeCharacter.id && onSelectionChange) {
                        onSelectionChange({
                            ...selectedItem,
                            seriesCharacterId: result.seriesCharacter.id,
                        } as Character & { type: "episode-character" });
                    }

                    await refreshSeriesCharacters();
                    toast.success(`角色「${episodeCharacter.name}」已提升到系列`);
                } catch (err) {
                    toast.error(err instanceof Error ? err.message : "提升失败");
                } finally {
                    setIsOperationLoading(false);
                }
            }
        });
    };

    // =========================================================================
    // PUSH (Episode -> Series Update)
    // =========================================================================

    const handlePushEpisodeLocation = async (item: InspectableItem) => {
        if (!seriesId || item.type !== "episode-location") return;
        const episodeLocation = item as EpisodeLocation;

        setConfirmation({
            title: "确认同步",
            message: `确定要将地点「${episodeLocation.name}」的变更同步到系列地点吗？这将覆盖系列地点的当前信息。`,
            action: async () => {
                setIsOperationLoading(true);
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

                    await refreshSeries();
                    toast.success("已同步更新到系列地点");
                } catch (err) {
                    toast.error(err instanceof Error ? err.message : "同步失败");
                } finally {
                    setIsOperationLoading(false);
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
                setIsOperationLoading(true);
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

                    await refreshSeriesItems();
                    toast.success("已同步更新到系列物品");
                } catch (err) {
                    toast.error(err instanceof Error ? err.message : "同步失败");
                } finally {
                    setIsOperationLoading(false);
                }
            }
        });
    };

    const handlePushEpisodeCharacter = async (item: InspectableItem) => {
        if (item.type !== "episode-character" || !seriesId) return;
        const episodeCharacter = item as Character;

        if (!episodeCharacter.seriesCharacterId) return;

        setConfirmation({
            title: "确认更新",
            message: `⚠️ 警告：这将使用当前角色的数据覆盖系列角色「${episodeCharacter.name}」的所有属性！\n\n此操作会影响该系列下的所有其他集。确定要继续吗？`,
            variant: "destructive",
            action: async () => {
                setIsOperationLoading(true);
                try {
                    const res = await fetch(`/api/series/${seriesId}/characters/push`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ episodeCharacterId: episodeCharacter.id }),
                    });

                    if (!res.ok) {
                        const data = await res.json();
                        throw new Error(data.error || data.message || "更新失败");
                    }

                    await refreshSeriesCharacters();
                    toast.success(`系列角色「${episodeCharacter.name}」已更新`);
                } catch (err) {
                    toast.error(err instanceof Error ? err.message : "更新失败");
                } finally {
                    setIsOperationLoading(false);
                }
            }
        });
    };

    // =========================================================================
    // SYNC FROM SERIES (Series -> Episode Update)
    // =========================================================================

    const handleSyncEpisodeCharacter = async (item: InspectableItem) => {
        if (item.type !== "episode-character") return;
        const episodeCharacter = item as Character;

        if (!episodeCharacter.seriesCharacterId) {
            toast.error("该角色未关联系列角色");
            return;
        }

        setConfirmation({
            title: "确认同步",
            message: `确定要从系列角色同步最新数据到本集角色「${episodeCharacter.name}」吗？这将覆盖本集角色的当前信息（除状态外）。`,
            action: async () => {
                setIsOperationLoading(true);
                try {
                    const res = await fetch(`/api/episodes/${episodeId}/characters/${episodeCharacter.id}/sync-from-series`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                    });

                    if (!res.ok) {
                        const data = await res.json();
                        throw new Error(data.error || data.message || "同步失败");
                    }

                    const updatedCharacter = await res.json();

                    // Update character in state
                    characters.setCharacters(prev =>
                        prev.map(c => c.id === episodeCharacter.id
                            ? { ...c, ...updatedCharacter }
                            : c
                        )
                    );

                    // Update selected item if it's this character
                    if (selectedItem?.id === episodeCharacter.id && onSelectionChange) {
                        onSelectionChange({
                            ...updatedCharacter,
                            type: "episode-character"
                        } as Character & { type: "episode-character" });
                    }

                    toast.success(`角色「${episodeCharacter.name}」已从系列同步更新`);
                } catch (err) {
                    toast.error(err instanceof Error ? err.message : "同步失败");
                } finally {
                    setIsOperationLoading(false);
                }
            }
        });
    };

    const handleSyncFromSeries = (item: InspectableItem) => {
        if (item.type === "episode-character") {
            handleSyncEpisodeCharacter(item);
        }
        // Future: Add location and item sync handlers here
    };

    return {
        isPromoting, // Actually "isOperationLoading"
        confirmation,
        setConfirmation,
        handleUseItem,
        handleUseSeriesLocation,
        handleUseSeriesItem,
        handleUseSeriesCharacter,
        handleDeleteResource,
        handlePromoteEpisodeLocation,
        handlePromoteEpisodeItem,
        handlePromoteEpisodeCharacter,
        handlePushEpisodeLocation,
        handlePushEpisodeItem,
        handlePushEpisodeCharacter,
        handleSyncFromSeries
    };
}
