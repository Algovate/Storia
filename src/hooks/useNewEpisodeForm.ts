import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { RepresentationType } from "@/lib/style/profiles";
import type { PanelingStrategy } from "@/lib/story/panelingStrategy";
import { parseProductionLocks } from "@/lib/utils/productionLocks";
import { apiGet, apiPost } from "@/lib/utils/apiClient";
import { DEFAULT_IMAGE_MODEL } from "@/lib/config/constants";
import { DEFAULT_PANELING_STRATEGY } from "@/lib/story/panelingStrategy";

interface Series {
    id: string;
    name: string;
    description: string | null;
    representationType?: RepresentationType | null;
    panelingStrategy?: PanelingStrategy | null;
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
    const [imageGenModel, setImageGenModel] = useState(DEFAULT_IMAGE_MODEL);
    const [representationType, setRepresentationType] = useState<RepresentationType>("comic");
    const [panelingStrategy, setPanelingStrategy] = useState<PanelingStrategy>(DEFAULT_PANELING_STRATEGY);
    const [stylePreset, setStylePreset] = useState<string | null>(null);
    const [styleDetail, setStyleDetail] = useState("");
    const [targetDuration, setTargetDuration] = useState("90");
    const [editingBuffer, setEditingBuffer] = useState(1.0);
    const [isTargetDurationLocked, setIsTargetDurationLocked] = useState(false);
    const [isPanelingStrategyLocked, setIsPanelingStrategyLocked] = useState(false);
    const [videoMode, setVideoMode] = useState<"dialogue" | "narrative">("narrative");

    // Fetch series list on mount
    useEffect(() => {
        async function fetchSeries() {
            try {
                const result = await apiGet<Series[]>("/api/series");
                if (result.success && result.data) {
                    setSeriesList(result.data);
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
                if (series.stylePreset !== undefined) {
                    setStylePreset(series.stylePreset);
                }
                if (series.panelingStrategy) {
                    setPanelingStrategy(series.panelingStrategy);
                } else {
                    setPanelingStrategy(DEFAULT_PANELING_STRATEGY);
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
                const locks = parseProductionLocks(series.productionLocks);
                setIsTargetDurationLocked(locks.targetDuration === true);
                setIsPanelingStrategyLocked(locks.panelingStrategy === true);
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
            setIsTargetDurationLocked(false);
            setIsPanelingStrategyLocked(false);
            setPanelingStrategy(DEFAULT_PANELING_STRATEGY);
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
                const result = await apiGet<Series & { episodes?: Array<{ episodeNumber?: number | null }> }>(`/api/series/${seriesId}`);
                if (!result.success || !result.data) return;
                const data = result.data;
                if (!isActive) return;
                const numbers = (data.episodes || [])
                    .map((episode: { episodeNumber?: number | null }) => episode.episodeNumber)
                    .filter((value: number | null | undefined): value is number => typeof value === "number");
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
            const result = await apiPost<{ id: string }>("/api/episodes", {
                name,
                description,
                seriesId: seriesId || undefined,
                episodeNumber: seriesId ? episodeNumber : undefined,
                ttsModel,
                imageGenModel,
                representationType,
                panelingStrategy,
                stylePreset,
                styleDetail,
                targetDuration: parseInt(targetDuration),
                editingBuffer,
                videoMode,
            });

            if (!result.success || !result.data) {
                throw new Error(result.error || "创建项目失败");
            }

            const episode = result.data;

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
    }, [name, description, seriesId, episodeNumber, ttsModel, imageGenModel, representationType, panelingStrategy, stylePreset, styleDetail, targetDuration, editingBuffer, videoMode, router, options]);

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
        panelingStrategy,
        setPanelingStrategy,
        stylePreset,
        setStylePreset,
        styleDetail,
        setStyleDetail,
        targetDuration,
        setTargetDuration,
        editingBuffer,
        setEditingBuffer,
        isTargetDurationLocked,
        isPanelingStrategyLocked,
        videoMode,
        setVideoMode,

        // Actions
        handleSubmit,
    };
}
