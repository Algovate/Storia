import { useState, useCallback, useEffect, useRef } from "react";
import { useToast } from "@/components/ui";
import type { EpisodeItem } from "@/types/episode";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/utils/apiClient";

interface UseItemsOptions {
    episodeId: string;
    initialItems?: EpisodeItem[];
}

export function useItems({ episodeId, initialItems = [] }: UseItemsOptions) {
    const toast = useToast();
    const toastRef = useRef(toast);
    const [items, setItems] = useState<EpisodeItem[]>(initialItems);
    const [isLoading, setIsLoading] = useState(false);

    // Keep toast ref in sync
    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    const fetchItems = useCallback(async () => {
        setIsLoading(true);
        try {
            const result = await apiGet<EpisodeItem[]>(`/api/episodes/${episodeId}/items`);
            if (result.success && result.data) {
                setItems(result.data);
            } else {
                throw new Error(result.error || "Failed to fetch items");
            }
        } catch (error) {
            console.error("Failed to fetch items:", error);
            toastRef.current.error("获取物品列表失败");
        } finally {
            setIsLoading(false);
        }
    }, [episodeId]);

    useEffect(() => {
        if (initialItems.length === 0) {
            fetchItems();
        }
    }, [fetchItems, initialItems.length]);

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
            const result = await apiPost<EpisodeItem>(`/api/episodes/${episodeId}/items`, {
                name,
                description: description || undefined,
                category: category || undefined,
                imageUrl: imageUrl || undefined,
                seriesItemId: seriesItemId || undefined,
            });

            if (!result.success || !result.data) {
                throw new Error(result.error || "Failed to add item");
            }

            let newItem = result.data;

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
                        toastRef.current.warning("物品已创建，但图片上传失败");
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
                    toastRef.current.warning("物品已创建，但图片上传出错");
                }
            }

            setItems(prev => [...prev, newItem]);
            toastRef.current.success(`物品「${name}」已添加`);
            return newItem;
        } catch (error) {
            const message = error instanceof Error ? error.message : "添加物品失败";
            toastRef.current.error(message);
            throw error;
        }
    }, [episodeId]);

    const handleUpdateItem = useCallback(async (id: string, updates: Partial<EpisodeItem>) => {
        try {
            const result = await apiPatch<EpisodeItem>(`/api/episodes/${episodeId}/items/${id}`, updates);

            if (!result.success || !result.data) {
                throw new Error(result.error || "Failed to update item");
            }

            const updated = result.data;
            setItems(prev => prev.map(item => item.id === id ? updated : item));
            return updated;
        } catch (error) {
            const message = error instanceof Error ? error.message : "更新物品失败";
            toastRef.current.error(message);
            throw error;
        }
    }, [episodeId]);



    const handleDeleteItem = useCallback(async (id: string) => {
        try {
            const result = await apiDelete(`/api/episodes/${episodeId}/items/${id}`);

            if (!result.success) {
                let errorMessage = result.error || "Failed to delete item";

                // 后端现在返回详细的引用信息（中文），直接显示
                // 例如: "Item is referenced by 2 个场景 (测试场景、街道场景 等) 和 5 个分镜"
                if (errorMessage.includes("referenced by")) {
                    // 提取引用详情
                    const match = errorMessage.match(/referenced by (.+)$/);
                    if (match) {
                        errorMessage = `无法删除：该物品正在被 ${match[1]} 使用中。\n请先移除相关引用后再删除。`;
                    } else {
                        errorMessage = "无法删除：该物品正在被场景或分镜使用中。请先移除相关引用后再删除。";
                    }
                } else if (errorMessage === "Failed to delete item") {
                    errorMessage = "删除物品失败";
                }

                throw new Error(errorMessage);
            }

            setItems(prev => prev.filter(item => item.id !== id));
            toastRef.current.success("物品已删除");
        } catch (error) {
            const message = error instanceof Error ? error.message : "删除物品失败";
            toastRef.current.error(message);
            throw error;
        }
    }, [episodeId]);

    return {
        items,
        isLoading,
        fetchItems,
        handleAddItem,
        handleUpdateItem,
        handleDeleteItem,
    };
}
