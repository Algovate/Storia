
import { useState, useEffect, useMemo } from "react";
import { useToast } from "@/components/ui";
import { useEpisodeNameUpdate } from "@/hooks/useEpisodeNameUpdate";
import { useStoryEditor } from "@/hooks/useStoryEditor";
import { useCharacters } from "@/hooks/useCharacters";
import { useScenes } from "@/hooks/useScenes";
import { useEpisode } from "@/hooks/useEpisode";
import { useParseResultSync } from "@/hooks/useParseResultSync";
import { useLocations } from "@/hooks/useLocations";
import { useItems } from "@/hooks/useItems";
import type { ScriptDetailLevel } from "@/types/script";
import type { ReferenceStatus } from "@/types/reference";

// Type definition for NewAsset
export interface NewAsset { id: string; name: string; description?: string | null; }

export function useStoryPageData(episodeId: string) {
    const toast = useToast();

    // UI State
    const [expandedImage, setExpandedImage] = useState<string | null>(null);
    const [expandedSceneId, setExpandedSceneId] = useState<string | null>(null);
    const [taskLastUpdate, setTaskLastUpdate] = useState<number>(0);
    const [isSyncingSeries, setIsSyncingSeries] = useState(false);

    // New Assets State
    const [newCharacters, setNewCharacters] = useState<NewAsset[]>([]);
    const [newScenes, setNewScenes] = useState<NewAsset[]>([]);
    const [showNewAssetsPanel, setShowNewAssetsPanel] = useState(false);

    // Reference Image Guide State
    const [referenceStatus, setReferenceStatus] = useState<ReferenceStatus | null>(null);
    const [showReferenceGuide, setShowReferenceGuide] = useState(false);

    // Resource Library State
    const [isResourceLibraryOpen, setIsResourceLibraryOpen] = useState(false);
    const [inspectLocationId, setInspectLocationId] = useState<string | null>(null);
    const [inspectCharacterId, setInspectCharacterId] = useState<string | null>(null);
    const [inspectItemId, setInspectItemId] = useState<string | null>(null);

    // Data Fetching
    const { episode, isLoading, refreshEpisode } = useEpisode({ episodeId });

    // Updates
    const { updateName: handleNameUpdate } = useEpisodeNameUpdate({
        episodeId,
        onSuccess: refreshEpisode,
    });

    const characters = useCharacters({
        episodeId,
        initialCharacters: episode?.characters || [],
        onUpdate: refreshEpisode,
        setTaskLastUpdate,
    });

    const scenes = useScenes({
        episodeId,
        initialScenes: episode?.story?.scenes || [],
        onUpdate: refreshEpisode,
        setTaskLastUpdate,
    });

    const locations = useLocations({ episodeId });

    const items = useItems({
        episodeId,
        initialItems: episode?.items || [],
    });

    // Resource Inspection Handlers
    const handleInspectLocation = (locationId: string) => {
        setInspectLocationId(locationId);
        setInspectCharacterId(null);
        setInspectItemId(null);
        setIsResourceLibraryOpen(true);
    };

    const handleInspectCharacter = (characterId: string) => {
        setInspectCharacterId(characterId);
        setInspectLocationId(null);
        setInspectItemId(null);
        setIsResourceLibraryOpen(true);
    };

    const handleInspectItem = (itemId: string) => {
        setInspectItemId(itemId);
        setInspectLocationId(null);
        setInspectCharacterId(null);
        setIsResourceLibraryOpen(true);
    };

    // Parse Sync
    const { setParseResult, hasParsed } = useParseResultSync({
        characters,
        scenes,
    });

    useEffect(() => {
        if (episode && (episode.characters?.length || episode.story?.scenes?.length)) {
            setParseResult({
                characters: episode.characters,
                story: { scenes: episode.story?.scenes }
            });
        }
    }, [episode, setParseResult]);

    // Story Editor
    const initialScript = useMemo(() => {
        if (!episode?.story) return null;
        return {
            storySummary: episode.story.storySummary || "",
            detailLevel: "medium" as ScriptDetailLevel,
        };
    }, [episode?.story]);

    const storyEditor = useStoryEditor({
        episodeId,
        initialText: episode?.story?.rawText || "",
        initialVideoMode: episode?.videoMode || "narrative",
        initialScript,
        onParseSuccess: (data) => {
            setParseResult({
                characters: data.characters,
                story: data.story,
            });
            if (data.newCharacters?.length || data.newScenes?.length) {
                setNewCharacters(data.newCharacters || []);
                setNewScenes(data.newScenes || []);
                setShowNewAssetsPanel(true);
            }
            // Check for reference status from parsing
            if (data.referenceStatus) {
                setReferenceStatus(data.referenceStatus);
                setShowReferenceGuide(true);
            }
            // Refresh items as parsing might have extracted new items
            items.fetchItems();
        },
    });

    // Actions
    const handleSyncSeries = async () => {
        if (!episode?.seriesId) {
            toast.error("剧集未关联系列");
            return;
        }

        setIsSyncingSeries(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/sync-series`, {
                method: "POST",
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.message || "同步失败");
            }

            const syncedCount = (data.charactersCreated || 0) + (data.charactersLinked || 0);
            const baselineCount = data.baselinesSynced?.length || 0;
            toast.success(`同步完成：${syncedCount} 个角色，${baselineCount} 项设置`);
            refreshEpisode();
        } catch (error) {
            const msg = error instanceof Error ? error.message : "同步失败";
            toast.error(msg);
        } finally {
            setIsSyncingSeries(false);
        }
    };

    return {
        // Data
        episode,
        isLoading,
        characters,
        scenes,
        locations,
        items,
        storyEditor,
        hasParsed,

        // Counts
        counts: {
            character: characters.characters.length,
            scene: scenes.scenes.length,
            item: items.items.length,
            panel: episode?.panels?.length ?? 0,
            shot: scenes.scenes.reduce((acc, scene) => acc + (scene.shots?.length || 0), 0),
        },

        // State & Setters
        state: {
            expandedImage,
            expandedSceneId,
            taskLastUpdate,
            isSyncingSeries,
            newCharacters,
            newScenes,
            showNewAssetsPanel,
            isResourceLibraryOpen,
            inspectLocationId,
            inspectCharacterId,
            inspectItemId,
            referenceStatus,
            showReferenceGuide,
        },
        actions: {
            setExpandedImage,
            setExpandedSceneId,
            setShowNewAssetsPanel,
            setIsResourceLibraryOpen,
            refreshEpisode,
            handleNameUpdate,
            handleSyncSeries,
            handleInspectLocation,
            handleInspectCharacter,
            handleInspectItem,
            setInspectLocationId,
            setInspectCharacterId,
            setInspectItemId,
            setShowReferenceGuide,
        }
    };
}
