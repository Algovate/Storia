import { useState, useCallback, useEffect } from "react";
import { useToast } from "@/components/ui";
import type { EpisodeLocation } from "@prisma/client";

interface UseLocationsOptions {
    episodeId: string;
    // Initial data can be passed if we fetch it server-side or in parent
    initialLocations?: EpisodeLocation[];
}

export function useLocations({ episodeId, initialLocations = [] }: UseLocationsOptions) {
    const toast = useToast();
    const [locations, setLocations] = useState<EpisodeLocation[]>(initialLocations);
    const [isLoading, setIsLoading] = useState(false);

    const fetchLocations = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/locations`);
            if (!res.ok) throw new Error("Failed to fetch locations");
            const data = await res.json();
            setLocations(data);
        } catch (error) {
            console.error(error);
            toast.error("获取场景资源失败");
        } finally {
            setIsLoading(false);
        }
    }, [episodeId, toast]);

    // Initial fetch if no initial data provided or we want to ensure freshness
    useEffect(() => {
        if (initialLocations.length === 0) {
            fetchLocations();
        }
    }, [episodeId, fetchLocations, initialLocations.length]);

    const handleAddLocation = useCallback(async (name: string, description: string, seriesLocationId?: string) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}/locations`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, description, seriesLocationId }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "创建场景失败");
            }

            const newLocation = await res.json();
            setLocations(prev => [...prev, newLocation]);
            toast.success(`已添加场景「${newLocation.name}」`);
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "创建场景失败");
            throw error; // Re-throw to let component handle state
        }
    }, [episodeId, toast]);

    const handleUpdateLocation = useCallback(async (id: string, updates: Partial<EpisodeLocation>) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}/locations/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updates),
            });

            if (!res.ok) throw new Error("Update failed");

            setLocations(prev => prev.map(loc =>
                loc.id === id ? { ...loc, ...updates } : loc
            ));

            toast.success("场景信息已更新");
        } catch (error) {
            console.error(error);
            toast.error("更新场景信息失败");
        }
    }, [episodeId, toast]);

    return {
        locations,
        isLoading,
        fetchLocations,
        handleAddLocation,
        handleUpdateLocation
    };
}
