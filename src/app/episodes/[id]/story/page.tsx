"use client";

import { useState, useEffect, use, useMemo } from "react";
import Link from "next/link";
import { useToast, LoadingSpinner, Button } from "@/components/ui";
import { RefreshCw, Sparkles, Library } from "lucide-react";
import { EpisodeHeader } from "@/components/episode";
import { TaskQueueMiniBar } from "@/components/episode/TaskQueueMiniBar";
import { StoryEditor } from "@/components/episode/StoryEditor";
import { CharacterImageModal } from "@/components/episode/CharacterImageModal";
import { SceneImageModal } from "@/components/episode/SceneImageModal";
import { NewAssetsPromotionPanel } from "@/components/episode/NewAssetsPromotionPanel";
import { useStoryEditor } from "@/hooks/useStoryEditor";
import { useCharacters } from "@/hooks/useCharacters";
import { useScenes } from "@/hooks/useScenes";
import { useEpisode } from "@/hooks/useEpisode";
import { useParseResultSync } from "@/hooks/useParseResultSync";
import { useLocations } from "@/hooks/useLocations";
import { useItems } from "@/hooks/useItems";
import { ResourceLibraryDialog } from "@/components/episode/resources/ResourceLibraryDialog";
import type { ScriptDetailLevel } from "@/types/script";

interface StoryPageProps {
    params: Promise<{ id: string }>;
}


export default function StoryPage({ params }: StoryPageProps) {
    const { id: episodeId } = use(params);
    const toast = useToast();

    const [expandedImage, setExpandedImage] = useState<string | null>(null);
    const [expandedSceneId, setExpandedSceneId] = useState<string | null>(null);
    const [taskLastUpdate, setTaskLastUpdate] = useState<number>(0);
    const [isSyncingSeries, setIsSyncingSeries] = useState(false);


    // New assets from parsing (for promotion to series)
    interface NewAsset { id: string; name: string; description?: string | null; }
    const [newCharacters, setNewCharacters] = useState<NewAsset[]>([]);
    const [newScenes, setNewScenes] = useState<NewAsset[]>([]);
    const [showNewAssetsPanel, setShowNewAssetsPanel] = useState(false);

    const { episode: episode, isLoading, refreshEpisode: refreshEpisode } = useEpisode({ episodeId: episodeId });

    const characters = useCharacters({
        episodeId: episodeId,
        initialCharacters: episode?.characters || [],
        onUpdate: refreshEpisode,
        setTaskLastUpdate,
    });

    const scenes = useScenes({
        episodeId: episodeId,
        initialScenes: episode?.story?.scenes || [],
        onUpdate: refreshEpisode,
        setTaskLastUpdate,
    });

    const locations = useLocations({
        episodeId: episodeId,
    });

    const items = useItems({
        episodeId: episodeId,
        initialItems: episode?.items || [],
    });

    const [isResourceLibraryOpen, setIsResourceLibraryOpen] = useState(false);
    const [inspectLocationId, setInspectLocationId] = useState<string | null>(null);
    const [inspectCharacterId, setInspectCharacterId] = useState<string | null>(null);
    const [inspectItemId, setInspectItemId] = useState<string | null>(null);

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
    }, [episode]);

    const initialScript = useMemo(() => {
        if (!episode?.story) return null;
        return {
            storySummary: episode.story.storySummary || "",
            detailLevel: "medium" as ScriptDetailLevel,
        };
    }, [episode?.story]);

    const storyEditor = useStoryEditor({
        episodeId: episodeId,
        initialText: episode?.story?.rawText || "",
        initialScript,
        onParseSuccess: (data) => {
            setParseResult({
                characters: data.characters,
                story: data.story,
            });
            // Check for new assets to promote
            if (data.newCharacters?.length || data.newScenes?.length) {
                setNewCharacters(data.newCharacters || []);
                setNewScenes(data.newScenes || []);
                setShowNewAssetsPanel(true);
            }
            // Refresh items as parsing might have extracted new items
            items.fetchItems();
        },
    });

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

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <LoadingSpinner size="lg" />
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden">
            <EpisodeHeader
                episodeId={episodeId}
                episodeName={episode?.name}
                seriesId={episode?.series?.id}
                seriesName={episode?.series?.name}
                center={
                    <TaskQueueMiniBar
                        episodeId={episodeId}
                        lastUpdate={taskLastUpdate}
                        id="story-task-queue-mini"
                        onTaskComplete={(task) => {
                            // Refresh episode data when a task completes (e.g., character reference image)
                            if (task.status === 'SUCCEEDED') {
                                refreshEpisode();
                            }
                        }}
                    />
                }
            >
                {/* Series Actions (moved from Workshop Header) */}
                <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setIsResourceLibraryOpen(true)}
                    className="mr-2"
                >
                    <Library className="mr-1.5 h-4 w-4" />
                    资源库
                </Button>
                {episode?.seriesId && (
                    <>
                        <Button
                            size="sm"
                            variant="secondary"
                            onClick={handleSyncSeries}
                            disabled={isSyncingSeries}
                        >
                            <RefreshCw className="mr-1.5 h-4 w-4" />
                            同步系列
                        </Button>
                        <Link href={`/series/${episode.seriesId}`}>
                            <Button size="sm" variant="outline">
                                <Sparkles className="mr-1.5 h-4 w-4" />
                                系列设定
                            </Button>
                        </Link>
                    </>
                )}
            </EpisodeHeader>

            <main className="flex-1 flex overflow-hidden relative">
                <StoryEditor
                    storyEditor={storyEditor}
                    hasParsed={hasParsed}
                    episodeId={episodeId}
                    characterCount={characters.characters.length}
                    sceneCount={scenes.scenes.length}
                    scenes={scenes}
                    locations={locations.locations}
                    onInspectLocation={handleInspectLocation}
                    onInspectCharacter={handleInspectCharacter}
                    onInspectItem={handleInspectItem}
                    characters={characters.characters}
                    items={items.items}
                    seriesId={episode?.seriesId || null}
                />
            </main>

            <ResourceLibraryDialog
                isOpen={isResourceLibraryOpen}
                onOpenChange={(open) => {
                    setIsResourceLibraryOpen(open);
                    if (!open) {
                        setInspectLocationId(null);
                        setInspectCharacterId(null);
                        setInspectItemId(null);
                    }
                }}
                episodeId={episodeId}
                seriesId={episode?.seriesId || null}
                locations={locations.locations}
                characters={characters}
                items={items.items}
                onAddLocation={locations.handleAddLocation}
                onUpdateLocation={locations.handleUpdateLocation}
                onDeleteLocation={locations.handleDeleteLocation}
                onRefreshLocations={locations.fetchLocations}
                onAddItem={items.handleAddItem}
                onUpdateItem={items.handleUpdateItem}
                onDeleteItem={items.handleDeleteItem}
                onRefreshItems={items.fetchItems}
                highlightId={inspectLocationId}
                highlightCharacterId={inspectCharacterId}
                highlightItemId={inspectItemId}
            />

            <CharacterImageModal
                characters={characters.characters}
                currentCharacterId={expandedImage}
                onClose={() => setExpandedImage(null)}
                onNavigate={setExpandedImage}
            />

            <SceneImageModal
                scenes={scenes.scenes}
                currentSceneId={expandedSceneId}
                onClose={() => setExpandedSceneId(null)}
                onNavigate={setExpandedSceneId}
            />

            {/* New Assets Promotion Panel */}
            {showNewAssetsPanel && (
                <NewAssetsPromotionPanel
                    seriesId={episode?.seriesId || null}
                    newCharacters={newCharacters}
                    newScenes={newScenes}
                    onDismiss={() => setShowNewAssetsPanel(false)}
                    onPromoteComplete={refreshEpisode}
                />
            )}
        </div>
    );
}
