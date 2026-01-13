import { useState, useCallback, useEffect } from "react";
import { useToast } from "@/components/ui";
import type { EpisodeItem } from "@/types/episode";

interface UseItemsOptions {
    episodeId: string;
    initialItems?: EpisodeItem[];
}

export function useItems({ episodeId, initialItems = [] }: UseItemsOptions) {
    const toast = useToast();
    const [items, setItems] = useState<EpisodeItem[]>(initialItems);
    const [isLoading, setIsLoading] = useState(false);

    const fetchItems = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/items`);
            if (!res.ok) throw new Error("Failed to fetch items");
            const data = await res.json() as EpisodeItem[];
            setItems(data);
        } catch (error) {
            console.error("Failed to fetch items:", error);
            toast.error("获取物品列表失败");
        } finally {
            setIsLoading(false);
        }
    }, [episodeId, toast]);

    useEffect(() => {
        if (initialItems.length === 0) {
            fetchItems();
        }
    }, [episodeId, fetchItems, initialItems.length]);

    const handleAddItem = useCallback(async (
        name: string,
        description?: string,
        category?: string,
        imageUrl?: string,
        seriesItemId?: string,
        imageFile?: File
    ) => {
        try {
            // 1. Create item
            const res = await fetch(`/api/episodes/${episodeId}/items`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name,
                    description: description || undefined,
                    category: category || undefined,
                    imageUrl: imageUrl || undefined,
                    seriesItemId: seriesItemId || undefined,
                }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "Failed to add item");
            }

            let newItem = await res.json() as EpisodeItem;

            // 2. Upload image if present
            if (imageFile) {
                try {
                    const formData = new FormData();
                    formData.append("file", imageFile);

                    const uploadRes = await fetch(`/api/episodes/${episodeId}/items/${newItem.id}/image`, {
                        method: "POST",
                        body: formData,
                    });

                    if (!uploadRes.ok) {
                        toast.warning("物品已创建，但图片上传失败");
                    } else {
                        const uploadData = await uploadRes.json();
                        newItem = {
                            ...newItem,
                            imageUrl: uploadData.imageUrl,
                            thumbnailUrl: uploadData.thumbnailUrl,
                        };
                    }
                } catch (uploadErr) {
                    console.error("Image upload error:", uploadErr);
                    toast.warning("物品已创建，但图片上传出错");
                }
            }

            setItems(prev => [...prev, newItem]);
            toast.success(`物品「${name}」已添加`);
            return newItem;
        } catch (error) {
            const message = error instanceof Error ? error.message : "添加物品失败";
            toast.error(message);
            throw error;
        }
    }, [episodeId, toast]);

    const handleUpdateItem = useCallback(async (id: string, updates: Partial<EpisodeItem>) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}/items/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updates),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "Failed to update item");
            }

            const updated = await res.json() as EpisodeItem;
            setItems(prev => prev.map(item => item.id === id ? updated : item));
            return updated;
        } catch (error) {
            const message = error instanceof Error ? error.message : "更新物品失败";
            toast.error(message);
            throw error;
        }
    }, [episodeId, toast]);



    const handleDeleteItem = useCallback(async (id: string) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}/items/${id}`, {
                method: "DELETE",
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "Failed to delete item");
            }

            setItems(prev => prev.filter(item => item.id !== id));
            toast.success("物品已删除");
        } catch (error) {
            const message = error instanceof Error ? error.message : "删除物品失败";
            toast.error(message);
            throw error;
        }
    }, [episodeId, toast]);

    return {
        items,
        isLoading,
        handleAddItem,
        handleUpdateItem,
        handleDeleteItem,
        refresh: fetchItems,
    };
}
