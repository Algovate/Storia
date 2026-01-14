import { useState, useCallback, useEffect, useRef } from "react";
import { useToast } from "@/components/ui";
import type { EpisodeLocation } from "@/types/episode";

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
            const res = await fetch(`/api/episodes/${episodeId}/locations`);
            if (!res.ok) throw new Error("Failed to fetch locations");
            const data = await res.json();
            setLocations(data);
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
            const res = await fetch(`/api/episodes/${episodeId}/locations`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name,
                    description: description || undefined,
                    imageUrl: imageUrl || undefined,
                    seriesLocationId: seriesLocationId || undefined,
                }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "创建场景失败");
            }

            let newLocation = await res.json();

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
            const res = await fetch(`/api/episodes/${episodeId}/locations/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updates),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "更新场景信息失败");
            }

            const updated = await res.json();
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
            const res = await fetch(`/api/episodes/${episodeId}/locations/${id}`, {
                method: "DELETE",
            });

            if (!res.ok) {
                const data = await res.json();
                let errorMessage = data.error || "删除场景失败";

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
