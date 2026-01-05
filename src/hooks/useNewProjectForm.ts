import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { RepresentationType } from "@/lib/styleProfiles";

interface Series {
    id: string;
    name: string;
    description: string | null;
    representationType?: RepresentationType | null;
    stylePreset?: string | null;
    styleDetail?: string | null;
    ttsModel?: string | null;
    imageGenModel?: string | null;
}

interface UseNewProjectFormOptions {
    onSuccess?: (projectId: string) => void;
    initialSeriesId?: string;
}

export function useNewProjectForm(options?: UseNewProjectFormOptions) {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Series data
    const [seriesList, setSeriesList] = useState<Series[]>([]);
    const [isLoadingSeries, setIsLoadingSeries] = useState(true);

    // Form state
    const [name, setName] = useState("");
    const [lastAutoName, setLastAutoName] = useState<string | null>(null);
    const [hasCustomName, setHasCustomName] = useState(false);
    const [description, setDescription] = useState("");
    const [seriesId, setSeriesId] = useState<string | null>(options?.initialSeriesId || null);
    const [episodeNumber, setEpisodeNumber] = useState<number | null>(null);
    const [ttsModel, setTtsModel] = useState("volcengine");
    const [imageGenModel, setImageGenModel] = useState("doubao");
    const [representationType, setRepresentationType] = useState<RepresentationType>("comic");
    const [stylePreset, setStylePreset] = useState<string | null>(null);
    const [styleDetail, setStyleDetail] = useState("");
    const [targetDuration, setTargetDuration] = useState("180");

    // Fetch series list on mount
    useEffect(() => {
        async function fetchSeries() {
            try {
                const response = await fetch("/api/series");
                if (response.ok) {
                    const data = await response.json();
                    setSeriesList(data);
                }
            } catch (err) {
                console.error("Failed to fetch series:", err);
            } finally {
                setIsLoadingSeries(false);
            }
        }
        fetchSeries();
    }, []);

    const handleRepresentationTypeChange = useCallback((value: RepresentationType) => {
        setRepresentationType(value);
        setStylePreset(null); // Reset style preset when type changes
    }, []);

    const buildAutoName = useCallback((seriesName: string, episode: number | null) => {
        const episodeLabel = episode ? `第${episode}集` : "未编号";
        return `${seriesName} · ${episodeLabel}`;
    }, []);

    const handleSeriesChange = useCallback((newSeriesId: string | null) => {
        setSeriesId(newSeriesId);
        // Auto-suggest episode number based on series project count
        if (newSeriesId) {
            const series = seriesList.find(s => s.id === newSeriesId);
            if (series) {
                // We could fetch project count here, but for now just set to null
                setEpisodeNumber(1);
                if (series.representationType) {
                    setRepresentationType(series.representationType);
                }
                if (series.stylePreset !== undefined) {
                    setStylePreset(series.stylePreset);
                }
                if (series.styleDetail !== undefined) {
                    setStyleDetail(series.styleDetail ?? "");
                }
                if (series.ttsModel) {
                    setTtsModel(series.ttsModel);
                }
                if (series.imageGenModel) {
                    setImageGenModel(series.imageGenModel);
                }
                if (!hasCustomName) {
                    const autoName = buildAutoName(series.name, 1);
                    setName(autoName);
                    setLastAutoName(autoName);
                }
            }
        } else {
            setEpisodeNumber(null);
            if (!hasCustomName) {
                setName("");
                setLastAutoName(null);
            }
        }
    }, [seriesList, buildAutoName, hasCustomName]);

    const handleNameChange = useCallback((value: string) => {
        setName(value);
        if (value.trim() === "") {
            setHasCustomName(false);
            return;
        }
        if (!lastAutoName || value !== lastAutoName) {
            setHasCustomName(true);
        } else {
            setHasCustomName(false);
        }
    }, [lastAutoName]);

    useEffect(() => {
        if (!seriesId) return;
        const series = seriesList.find(s => s.id === seriesId);
        if (!series) return;
        if (hasCustomName) return;
        const autoName = buildAutoName(series.name, episodeNumber);
        setName(autoName);
        setLastAutoName(autoName);
    }, [seriesId, seriesList, episodeNumber, hasCustomName, buildAutoName]);

    const handleSubmit = useCallback(async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        try {
            const response = await fetch("/api/projects", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name,
                    description,
                    seriesId: seriesId || undefined,
                    episodeNumber: seriesId ? episodeNumber : undefined,
                    ttsModel,
                    imageGenModel,
                    representationType,
                    stylePreset,
                    styleDetail,
                    targetDuration: parseInt(targetDuration),
                }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "创建项目失败");
            }

            const project = await response.json();

            // If linked to series, trigger sync
            if (seriesId) {
                try {
                    await fetch(`/api/projects/${project.id}/sync-series`, {
                        method: "POST",
                    });
                } catch (syncErr) {
                    console.error("Failed to sync series:", syncErr);
                }
            }

            if (options?.onSuccess) {
                options.onSuccess(project.id);
            } else {
                router.push(`/projects/${project.id}`);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "创建项目失败");
        } finally {
            setIsLoading(false);
        }
    }, [name, description, seriesId, episodeNumber, ttsModel, imageGenModel, representationType, stylePreset, styleDetail, targetDuration, router, options]);

    const isValid = name.trim().length > 0;

    return {
        // State
        isLoading,
        error,
        isValid,

        // Series
        seriesList,
        isLoadingSeries,
        seriesId,
        setSeriesId: handleSeriesChange,
        episodeNumber,
        setEpisodeNumber,

        // Form values
        name,
        setName: handleNameChange,
        description,
        setDescription,
        ttsModel,
        setTtsModel,
        imageGenModel,
        setImageGenModel,
        representationType,
        handleRepresentationTypeChange,
        stylePreset,
        setStylePreset,
        styleDetail,
        setStyleDetail,
        targetDuration,
        setTargetDuration,

        // Actions
        handleSubmit,
    };
}
