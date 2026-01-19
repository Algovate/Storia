import { useState, useCallback, useEffect, useRef } from "react";
import { useToast } from "@/components/ui";
import type { EpisodeLocation } from "@/types/episode";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/utils/apiClient";

interface UseLocationsOptions {
    episodeId: string;
    // Initial data can be passed if we fetch it server-side or in parent
    initialLocations?: EpisodeLocation[];
}

export function useLocations({ episodeId, initialLocations = [] }: UseLocationsOptions) {
    const toast = useToast();
    const toastRef = useRef(toast);
    const [locations, setLocations] = useState<EpisodeLocation[]>(initialLocations);
    const [isLoading, setIsLoading] = useState(false);

    // Keep toast ref in sync
    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    const fetchLocations = useCallback(async () => {
        setIsLoading(true);
        try {
            const result = await apiGet<EpisodeLocation[]>(`/api/episodes/${episodeId}/locations`);
            if (result.success && result.data) {
                setLocations(result.data);
            } else {
                throw new Error(result.error || "Failed to fetch locations");
            }
        } catch (error) {
            console.error(error);
            toastRef.current.error("获取场景资源失败");
        } finally {
            setIsLoading(false);
        }
    }, [episodeId]);

    // Initial fetch if no initial data provided or we want to ensure freshness
    useEffect(() => {
        if (initialLocations.length === 0) {
            fetchLocations();
        }
    }, [fetchLocations, initialLocations.length]);

    const handleAddLocation = useCallback(async (
        name: string,
        description: string,
        imageUrl?: string,
        seriesLocationId?: string,
        imageFile?: File
    ) => {
        try {
            // 1. Create the location first
            const result = await apiPost<EpisodeLocation>(`/api/episodes/${episodeId}/locations`, {
                name,
                description: description || undefined,
                imageUrl: imageUrl || undefined,
                seriesLocationId: seriesLocationId || undefined,
            });

            if (!result.success || !result.data) {
                throw new Error(result.error || "创建场景失败");
            }

            let newLocation = result.data;

            // 2. If there is a file, upload it
            if (imageFile) {
                try {
                    const formData = new FormData();
                    formData.append("file", imageFile);

                    const uploadRes = await fetch(`/api/episodes/${episodeId}/locations/${newLocation.id}/image`, {
                        method: "POST",
                        body: formData,
                    });

                    if (!uploadRes.ok) {
                        toastRef.current.warning("场景已创建，但图片上传失败");
                    } else {
                        const uploadData = await uploadRes.json();
                        // Update the local object with the new image URLs
                        newLocation = {
                            ...newLocation,
                            imageUrl: uploadData.imageUrl,
                            thumbnailUrl: uploadData.thumbnailUrl,
                        };
                    }
                } catch (uploadErr) {
                    console.error("Image upload error:", uploadErr);
                    toastRef.current.warning("场景已创建，但图片上传出错");
                }
            }

            setLocations(prev => [...prev, newLocation]);
            toastRef.current.success(`已添加场景「${newLocation.name}」`);
            return newLocation;
        } catch (error) {
            toastRef.current.error(error instanceof Error ? error.message : "创建场景失败");
            throw error; // Re-throw to let component handle state
        }
    }, [episodeId]);

    const handleUpdateLocation = useCallback(async (id: string, updates: Partial<EpisodeLocation>) => {
        try {
            const result = await apiPatch<EpisodeLocation>(`/api/episodes/${episodeId}/locations/${id}`, updates);

            if (!result.success || !result.data) {
                throw new Error(result.error || "更新场景信息失败");
            }

            const updated = result.data;
            setLocations(prev => prev.map(loc => loc.id === id ? updated : loc));
            toastRef.current.success("场景信息已更新");
            return updated;
        } catch (error) {
            const message = error instanceof Error ? error.message : "更新场景信息失败";
            console.error("Failed to update location:", error);
            toastRef.current.error(message);
            throw error;
        }
    }, [episodeId]);

    const handleDeleteLocation = useCallback(async (id: string) => {
        try {
            const result = await apiDelete(`/api/episodes/${episodeId}/locations/${id}`);

            if (!result.success) {
                let errorMessage = result.error || "删除场景失败";

                // 后端返回详细的引用信息
                if (errorMessage.includes("referenced by")) {
                    const match = errorMessage.match(/referenced by (.+)$/);
                    if (match) {
                        errorMessage = `无法删除：该地点正在被 ${match[1]} 使用中。\n请先移除相关引用后再删除。`;
                    } else {
                        errorMessage = "无法删除：该地点正在被场景使用中。请先移除相关引用后再删除。";
                    }
                }

                throw new Error(errorMessage);
            }

            setLocations(prev => prev.filter(loc => loc.id !== id));
            toastRef.current.success("场景已删除");
        } catch (error) {
            const message = error instanceof Error ? error.message : "删除场景失败";
            console.error("Failed to delete location:", error);
            toastRef.current.error(message);
            throw error;
        }
    }, [episodeId]);

    return {
        locations,
        isLoading,
        fetchLocations,
        handleAddLocation,
        handleUpdateLocation,
        handleDeleteLocation
    };
}
