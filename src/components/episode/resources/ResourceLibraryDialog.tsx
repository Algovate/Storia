"use client";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { Upload, Image as ImageIcon, Loader2, X } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { LocationLibrary } from "./LocationLibrary";
import { SeriesLocationLibrary } from "./SeriesLocationLibrary";
import { ItemLibrary } from "./ItemLibrary";
import { SeriesItemLibrary } from "./SeriesItemLibrary";
import { SeriesCharacterLibrary } from "./SeriesCharacterLibrary";
import type { EpisodeLocation, SeriesLocation, EpisodeItem, SeriesItem, SeriesCharacter, Character } from "@/types/episode";
import { CharacterGrid } from "../CharacterGrid";
import type { useCharacters } from "@/hooks/useCharacters";
import { useSeriesLocations } from "@/hooks/useSeriesLocations";
import { useSeriesItems } from "@/hooks/useSeriesItems";
import { useSeriesCharacters } from "@/hooks/useSeriesCharacters";
import { useToast } from "@/components/ui";
import { ResourceSidebar, ResourceCategory } from "./ResourceSidebar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ResourceInspector, InspectableItem } from "./ResourceInspector";
import { CompactSelect } from "@/components/ui/CompactSelect";
import { ImageLightbox, LightboxImage } from "@/components/common/ImageLightbox";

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
    highlightId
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
        }
    }, [highlightId, locations]);
    const [editingResource, setEditingResource] = useState<InspectableItem | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);

    // Confirmation State
    const [confirmation, setConfirmation] = useState<{
        title: string;
        message: string;
        action: () => Promise<void>;
        variant?: "default" | "destructive";
    } | null>(null);
    const [isConfirmLoading, setIsConfirmLoading] = useState(false);

    // Edit Form State
    const [editName, setEditName] = useState("");
    const [editDesc, setEditDesc] = useState("");
    const [editSetting, setEditSetting] = useState("");
    const [editImageUrl, setEditImageUrl] = useState("");
    const [isUploadingImage, setIsUploadingImage] = useState(false);
    const [isDeletingImage, setIsDeletingImage] = useState(false);
    const [isPromoting, setIsPromoting] = useState(false);
    const [generationType, setGenerationType] = useState<"single" | "sheet">("single");
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Lightbox State
    const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);

    const handleResourceImageClick = (item: { name: string, imageUrl?: string | null }) => {
        if (item.imageUrl) {
            setLightboxImage({
                src: item.imageUrl,
                alt: item.name,
                title: item.name
            });
        }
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
        if (item.type === "episode-location") {
            const loc = item as EpisodeLocation;
            setEditingResource({ ...loc, type: "episode-location" });
            setEditName(loc.name);
            setEditDesc(loc.description || "");
            setEditSetting(loc.setting || "");
            setEditImageUrl(loc.imageUrl || "");
        } else if (item.type === "episode-item") {
            const itm = item as EpisodeItem;
            setEditingResource({ ...itm, type: "episode-item" });
            setEditName(itm.name);
            setEditDesc(itm.description || "");
            setEditSetting(""); // Items don't have setting
            setEditImageUrl(itm.imageUrl || "");
        } else {
            console.log("Edit not implemented for type:", item.type);
            toast.info("此类型资源暂不支持编辑");
        }
    };

    const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file || !editingResource) return;

        if (!file.type.startsWith("image/")) {
            toast.error("请选择图片文件");
            return;
        }

        setIsUploadingImage(true);
        try {
            const formData = new FormData();
            formData.append("file", file);

            let apiUrl = "";
            if (editingResource.type === "episode-location") {
                apiUrl = `/api/episodes/${episodeId}/locations/${editingResource.id}/image`;
            } else if (editingResource.type === "episode-item") {
                apiUrl = `/api/episodes/${episodeId}/items/${editingResource.id}/image`;
            } else {
                throw new Error("Unsupported resource type for image upload");
            }

            const res = await fetch(apiUrl, {
                method: "POST",
                body: formData,
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "上传失败");
            }

            const result = await res.json();
            setEditImageUrl(result.imageUrl || "");

            // Update selected item if it's the one being edited
            if (selectedItem?.id === editingResource.id) {
                setSelectedItem((prev: InspectableItem | null) => prev ? {
                    ...prev,
                    imageUrl: result.imageUrl,
                    thumbnailUrl: result.thumbnailUrl,
                } as InspectableItem : null);
            }

            // Update parent component
            if (editingResource.type === "episode-location") {
                await onUpdateLocation(editingResource.id, {
                    imageUrl: result.imageUrl,
                    thumbnailUrl: result.thumbnailUrl,
                });
            } else if (editingResource.type === "episode-item" && onUpdateItem) {
                await onUpdateItem(editingResource.id, {
                    imageUrl: result.imageUrl,
                    thumbnailUrl: result.thumbnailUrl,
                });
            }

            toast.success("图片上传成功");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "上传失败");
        } finally {
            setIsUploadingImage(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const handleImageUrlChange = async (imageUrl: string) => {
        if (!editingResource) return;

        setEditImageUrl(imageUrl);

        // If URL is empty, it means user is clearing it, but we don't auto-delete
        // User needs to explicitly click delete button
        if (!imageUrl.trim()) {
            return;
        }

        const currentImageUrl = hasImageUrl(editingResource) ? editingResource.imageUrl : null;
        // Auto-save URL if it's different from current
        if (imageUrl !== currentImageUrl) {
            try {
                let apiUrl = "";
                if (editingResource.type === "episode-location") {
                    apiUrl = `/api/episodes/${episodeId}/locations/${editingResource.id}/image`;
                } else if (editingResource.type === "episode-item") {
                    apiUrl = `/api/episodes/${episodeId}/items/${editingResource.id}/image`;
                } else {
                    return;
                }

                const res = await fetch(apiUrl, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ imageUrl }),
                });

                if (!res.ok) {
                    const data = await res.json();
                    throw new Error(data.error || "更新失败");
                }

                const result = await res.json();

                // Update selected item
                if (selectedItem?.id === editingResource.id) {
                    setSelectedItem((prev: InspectableItem | null) => prev ? {
                        ...prev,
                        imageUrl: result.imageUrl,
                    } as InspectableItem : null);
                }

                // Update parent component
                if (editingResource.type === "episode-location") {
                    await onUpdateLocation(editingResource.id, {
                        imageUrl: result.imageUrl,
                        thumbnailUrl: result.thumbnailUrl,
                    });
                } else if (editingResource.type === "episode-item" && onUpdateItem) {
                    await onUpdateItem(editingResource.id, {
                        imageUrl: result.imageUrl,
                        thumbnailUrl: result.thumbnailUrl,
                    });
                }
            } catch (err) {
                toast.error(err instanceof Error ? err.message : "更新失败");
                // Revert on error
                setEditImageUrl(hasImageUrl(editingResource) ? editingResource.imageUrl || "" : "");
            }
        }
    };

    const handleDeleteImage = async () => {
        if (!editingResource) return;
        const imageUrl = hasImageUrl(editingResource) ? editingResource.imageUrl : null;
        if (!imageUrl) return;

        if (!confirm("确定要删除这张图片吗？")) return;

        setIsDeletingImage(true);
        setIsDeletingImage(true);
        try {
            let apiUrl = "";
            if (editingResource.type === "episode-location") {
                apiUrl = `/api/episodes/${episodeId}/locations/${editingResource.id}/image`;
            } else if (editingResource.type === "episode-item") {
                apiUrl = `/api/episodes/${episodeId}/items/${editingResource.id}/image`;
            } else {
                throw new Error("Unsupported resource type");
            }

            const res = await fetch(apiUrl, {
                method: "DELETE",
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "删除失败");
            }

            setEditImageUrl("");

            // Update selected item
            if (selectedItem?.id === editingResource.id) {
                setSelectedItem((prev: InspectableItem | null) => prev ? {
                    ...prev,
                    imageUrl: null,
                    thumbnailUrl: null,
                } as InspectableItem : null);
            }

            // Update parent component
            if (editingResource.type === "episode-location") {
                await onUpdateLocation(editingResource.id, {
                    imageUrl: null,
                    thumbnailUrl: null,
                });
            } else if (editingResource.type === "episode-item" && onUpdateItem) {
                await onUpdateItem(editingResource.id, {
                    imageUrl: null,
                    thumbnailUrl: null,
                });
            }

            toast.success("图片已删除");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "删除失败");
        } finally {
            setIsDeletingImage(false);
        }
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

    const handleGenerateImage = async () => {
        if (!editingResource) return;
        setIsGenerating(true);
        try {
            let apiUrl = "";
            if (editingResource.type === "episode-item") {
                apiUrl = `/api/episodes/${episodeId}/items/${editingResource.id}/generate`;
            } else {
                toast.error("此类型暂不支持 AI 生成");
                return;
            }

            const res = await fetch(apiUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    // Optionally pass current edits if we supported generic generation with overrides
                    generationType: generationType
                }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "生成请求失败");
            }

            toast.success("AI 生成任务已提交，请稍候...");
            // We don't close the dialog or update image immediately, 
            // as it's an async background task. 
            // The UI will update via socket/polling when complete if looking at the list.
            // But while editing, we might want to poll or just let user know.

        } catch (err) {
            toast.error(err instanceof Error ? err.message : "生成失败");
        } finally {
            setIsGenerating(false);
        }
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

    const handleUpdateSubmit = async () => {
        if (!editingResource || !editName.trim()) return;
        setIsSubmitting(true);
        try {
            if (editingResource.type === "episode-location") {
                await onUpdateLocation(editingResource.id, {
                    name: editName,
                    description: editDesc,
                    setting: editSetting,
                });
            } else if (editingResource.type === "episode-item" && onUpdateItem) {
                await onUpdateItem(editingResource.id, {
                    name: editName,
                    description: editDesc,
                });
            }

            const currentId = editingResource.id;
            setEditingResource(null); // Close dialog

            // Also update selected item if it's the one being edited
            if (selectedItem?.id === currentId) {
                setSelectedItem((prev: InspectableItem | null) => prev ? {
                    ...prev,
                    name: editName,
                    description: editDesc,
                    setting: editSetting
                } as InspectableItem : null);
            }

            toast.success("更新成功");
        } catch (error) {
            toast.error("更新失败，请重试");
        } finally {
            setIsSubmitting(false);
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
            <Dialog open={!!editingResource} onOpenChange={(open) => !open && setEditingResource(null)}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <div className="space-y-4 py-4">
                        <h3 className="text-lg font-medium">编辑{editingResource?.type === "episode-item" ? "物品" : "地点"}</h3>

                        {/* Image Upload Section */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium">参考图片</label>
                            <div className="space-y-3">
                                {/* Image Preview */}
                                <div className="relative aspect-video w-full rounded-lg border-2 border-dashed border-muted-foreground/20 bg-muted/10 overflow-hidden">
                                    {editImageUrl ? (
                                        <>
                                            <Image
                                                src={editImageUrl}
                                                alt={editName || "Resource preview"}
                                                fill
                                                className="object-cover transition-opacity duration-300"
                                                sizes="(max-width: 768px) 100vw, 50vw"
                                                unoptimized
                                            />
                                            {hasImageUrl(editingResource) && editingResource.imageUrl && (
                                                <div className="absolute top-2 right-2">
                                                    <Button
                                                        size="icon"
                                                        variant="destructive"
                                                        className="h-8 w-8"
                                                        onClick={handleDeleteImage}
                                                        disabled={isDeletingImage}
                                                        title="删除图片"
                                                    >
                                                        {isDeletingImage ? (
                                                            <Loader2 className="h-4 w-4 animate-spin" />
                                                        ) : (
                                                            <X className="h-4 w-4" />
                                                        )}
                                                    </Button>
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground/50 gap-3">
                                            <ImageIcon className="h-12 w-12 opacity-50" />
                                            <span className="text-xs font-medium">暂无图片</span>
                                        </div>
                                    )}
                                </div>

                                {/* Upload Controls */}
                                <div className="flex gap-2">
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageUpload}
                                        className="hidden"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isUploadingImage || !editingResource}
                                        className="flex-1"
                                    >
                                        {isUploadingImage ? (
                                            <>
                                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                上传中...
                                            </>
                                        ) : (
                                            <>
                                                <Upload className="h-4 w-4 mr-2" />
                                                上传本地图片
                                            </>
                                        )}
                                    </Button>

                                    {editingResource?.type === "episode-item" && (
                                        <div className="flex gap-2 w-full">
                                            <div className="flex-1 min-w-[120px]">
                                                <CompactSelect
                                                    label="生成类型"
                                                    value={generationType}
                                                    onChange={(val) => setGenerationType(val as "single" | "sheet")}
                                                    options={[
                                                        { value: "single", label: "单图 (默认)", description: "标准概念图" },
                                                        { value: "sheet", label: "三视图", description: "正/侧/顶三视图" }
                                                    ]}
                                                    disabled={isGenerating || isUploadingImage}
                                                />
                                            </div>
                                            <div className="flex items-end">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={handleGenerateImage}
                                                    disabled={isGenerating || isUploadingImage}
                                                    className="mb-[1px]"
                                                >
                                                    {isGenerating ? (
                                                        <>
                                                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                            生成中...
                                                        </>
                                                    ) : (
                                                        <>
                                                            <span className="mr-2">✨</span>
                                                            AI 生成
                                                        </>
                                                    )}
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* URL Input */}
                                <div className="space-y-1">
                                    <label className="text-xs text-muted-foreground">或输入图片 URL</label>
                                    <Input
                                        value={editImageUrl}
                                        onChange={(e) => handleImageUrlChange(e.target.value)}
                                        placeholder="https://example.com/image.png"
                                        className="h-9 text-sm font-mono"
                                        disabled={isUploadingImage || isDeletingImage}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium">名称</label>
                            <Input
                                value={editName}
                                onChange={e => setEditName(e.target.value)}
                                placeholder="名称"
                                className="h-9"
                            />
                        </div>
                        {editingResource?.type === "episode-location" && (
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Setting (地点设置)</label>
                                <Input
                                    value={editSetting}
                                    onChange={e => setEditSetting(e.target.value)}
                                    placeholder="例如：昏暗的地下室，由火把照亮"
                                    className="h-9"
                                />
                            </div>
                        )}
                        <div className="space-y-2">
                            <label className="text-sm font-medium">描述</label>
                            <textarea
                                className="flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                                value={editDesc}
                                onChange={e => setEditDesc(e.target.value)}
                                placeholder="视觉描述..."
                            />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <Button
                                variant="outline"
                                onClick={() => setEditingResource(null)}
                            >
                                取消
                            </Button>
                            <Button
                                onClick={handleUpdateSubmit}
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? "保存中..." : "保存"}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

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
        </Dialog>
    );

}
