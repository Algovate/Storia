import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { RepresentationType } from "@/lib/style/profiles";

interface Series {
    id: string;
    name: string;
    description: string | null;
    representationType?: RepresentationType | null;
    sandiaoMode?: boolean | null;
    stylePreset?: string | null;
    styleDetail?: string | null;
    ttsModel?: string | null;
    imageGenModel?: string | null;
    targetDuration?: number | null;
    productionLocks?: string | Record<string, unknown> | null;
}

interface UseNewEpisodeFormOptions {
    onSuccess?: (episodeId: string) => void;
    initialSeriesId?: string;
}

export function useNewEpisodeForm(options?: UseNewEpisodeFormOptions) {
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
    const [episodeNumbers, setEpisodeNumbers] = useState<number[]>([]);
    const [episodeConflict, setEpisodeConflict] = useState(false);
    const [isCheckingEpisode, setIsCheckingEpisode] = useState(false);
    const [hasCustomEpisode, setHasCustomEpisode] = useState(false);
    const [suggestedEpisodeNumber, setSuggestedEpisodeNumber] = useState<number | null>(null);
    const [ttsModel, setTtsModel] = useState("volcengine");
    const [imageGenModel, setImageGenModel] = useState("doubao");
    const [representationType, setRepresentationType] = useState<RepresentationType>("comic");
    const [stylePreset, setStylePreset] = useState<string | null>(null);
    const [styleDetail, setStyleDetail] = useState("");
    const [targetDuration, setTargetDuration] = useState("90");
    const [editingBuffer, setEditingBuffer] = useState(1.0);
    const [sandiaoMode, setSandiaoMode] = useState(false);
    const [isTargetDurationLocked, setIsTargetDurationLocked] = useState(false);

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
        if (value !== "comic") {
            setSandiaoMode(false);
        }
    }, []);

    const buildAutoName = useCallback((seriesName: string, episode: number | null) => {
        const episodeLabel = episode ? `第${episode}集` : "未编号";
        return `${seriesName} · ${episodeLabel}`;
    }, []);

    const buildNextEpisodeNumber = useCallback((existing: number[]) => {
        const used = new Set(existing.filter((value) => Number.isFinite(value)));
        let next = 1;
        while (used.has(next)) {
            next += 1;
        }
        return next;
    }, []);

    const handleSeriesChange = useCallback((newSeriesId: string | null) => {
        setSeriesId(newSeriesId);
        // Auto-suggest episode number based on series episode count
        if (newSeriesId) {
            const series = seriesList.find(s => s.id === newSeriesId);
            if (series) {
                setEpisodeNumber(null);
                setHasCustomEpisode(false);
                if (series.representationType) {
                    setRepresentationType(series.representationType);
                }
                setSandiaoMode(series.sandiaoMode ?? false);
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
                // Inherit target duration from series
                if (series.targetDuration !== undefined && series.targetDuration !== null) {
                    setTargetDuration(String(series.targetDuration));
                }
                // Check if target duration is locked
                let locks: Record<string, unknown> = {};
                if (series.productionLocks) {
                    try {
                        locks = typeof series.productionLocks === "string"
                            ? JSON.parse(series.productionLocks)
                            : series.productionLocks;
                    } catch {
                        // ignore parse errors
                    }
                }
                setIsTargetDurationLocked(locks.targetDuration === true);
                if (!hasCustomName) {
                    const autoName = buildAutoName(series.name, null);
                    setName(autoName);
                    setLastAutoName(autoName);
                }
            }
        } else {
            setEpisodeNumber(null);
            setEpisodeNumbers([]);
            setEpisodeConflict(false);
            setHasCustomEpisode(false);
            setSuggestedEpisodeNumber(null);
            setSandiaoMode(false);
            setIsTargetDurationLocked(false);
            if (!hasCustomName) {
                setName("");
                setLastAutoName(null);
            }
        }
    }, [seriesList, buildAutoName, hasCustomName]);

    const handleEpisodeNumberChange = useCallback((value: number | null) => {
        setEpisodeNumber(value);
        setHasCustomEpisode(true);
    }, []);

    useEffect(() => {
        if (!seriesId) return;
        let isActive = true;
        const fetchSeriesDetail = async () => {
            setIsCheckingEpisode(true);
            try {
                const response = await fetch(`/api/series/${seriesId}`);
                if (!response.ok) return;
                const data = await response.json();
                if (!isActive) return;
                const numbers = (data.episodes || [])
                    .map((episode: { episodeNumber?: number | null }) => episode.episodeNumber)
                    .filter((value: number | null) => typeof value === "number") as number[];
                setEpisodeNumbers(numbers);
                if (!hasCustomEpisode) {
                    const nextEpisode = buildNextEpisodeNumber(numbers);
                    setSuggestedEpisodeNumber(nextEpisode);
                    setEpisodeNumber(nextEpisode);
                } else {
                    setSuggestedEpisodeNumber(buildNextEpisodeNumber(numbers));
                }
            } finally {
                if (isActive) {
                    setIsCheckingEpisode(false);
                }
            }
        };
        fetchSeriesDetail();
        return () => {
            isActive = false;
        };
    }, [seriesId, hasCustomEpisode, buildNextEpisodeNumber]);

    useEffect(() => {
        if (!seriesId || !episodeNumber) {
            setEpisodeConflict(false);
            return;
        }
        setEpisodeConflict(episodeNumbers.includes(episodeNumber));
    }, [episodeNumbers, episodeNumber, seriesId]);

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
            const response = await fetch("/api/episodes", {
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
                    editingBuffer,
                    sandiaoMode,
                }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "创建项目失败");
            }

            const episode = await response.json();

            // If linked to series, we use On-Demand Sync.
            // Do NOT trigger manual sync-series here.
            // Assets will be cloned lazily during story parsing.

            if (options?.onSuccess) {
                options.onSuccess(episode.id);
            } else {
                router.push(`/episodes/${episode.id}`);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "创建项目失败");
        } finally {
            setIsLoading(false);
        }
    }, [name, description, seriesId, episodeNumber, ttsModel, imageGenModel, representationType, stylePreset, styleDetail, targetDuration, editingBuffer, sandiaoMode, router, options]);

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
        setEpisodeNumber: handleEpisodeNumberChange,
        episodeConflict,
        isCheckingEpisode,
        suggestedEpisodeNumber,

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
        editingBuffer,
        setEditingBuffer,
        isTargetDurationLocked,
        sandiaoMode,
        setSandiaoMode,

        // Actions
        handleSubmit,
    };
}
