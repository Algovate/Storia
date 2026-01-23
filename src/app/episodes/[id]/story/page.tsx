"use client";

import { useState, useEffect, use, useMemo } from "react";
import Link from "next/link";
import { useToast, LoadingSpinner, Button } from "@/components/ui";
import { RefreshCw, Sparkles, Library } from "lucide-react";
import { EpisodeHeader } from "@/components/episode";
import { useEpisodeNameUpdate } from "@/hooks/useEpisodeNameUpdate";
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

    const { updateName: handleNameUpdate } = useEpisodeNameUpdate({
        episodeId,
        onSuccess: refreshEpisode,
    });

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

    const characterCount = characters.characters.length;
    const sceneCount = scenes.scenes.length;
    const itemCount = items.items.length;
    const panelCount = episode?.panels?.length ?? 0;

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
            <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100">
                <div className="flex flex-col items-center gap-3">
                    <LoadingSpinner size="lg" />
                    <span className="text-xs uppercase tracking-[0.35em] text-slate-400">正在加载剧本</span>
                </div>
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden">
            <div className="relative bg-slate-950 text-slate-100">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.18),_transparent_55%),radial-gradient(circle_at_bottom,_rgba(148,163,184,0.18),_transparent_60%)]" />
                <div className="absolute left-0 top-0 h-full w-full opacity-60">
                    <div className="absolute left-[-120px] top-[-120px] h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl" />
                    <div className="absolute right-[-160px] bottom-[-140px] h-80 w-80 rounded-full bg-slate-500/30 blur-3xl" />
                </div>
                <div className="relative">
                    <EpisodeHeader
                        episodeId={episodeId}
                        episodeName={episode?.name}
                        seriesId={episode?.series?.id}
                        seriesName={episode?.series?.name}
                        onNameUpdate={handleNameUpdate}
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
                        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2 py-1">
                            <Button
                                size="sm"
                                variant="ghost"
                                type="button"
                                onClick={() => setIsResourceLibraryOpen(true)}
                                className="text-white hover:bg-white/10"
                            >
                                <Library className="mr-1.5 h-4 w-4" />
                                资源库
                            </Button>
                            {episode?.seriesId && (
                                <>
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        type="button"
                                        onClick={handleSyncSeries}
                                        disabled={isSyncingSeries}
                                    >
                                        <RefreshCw className="mr-1.5 h-4 w-4" />
                                        同步系列
                                    </Button>
                                    <Link href={`/series/${episode.seriesId}`}>
                                        <Button size="sm" variant="outline" type="button">
                                            <Sparkles className="mr-1.5 h-4 w-4" />
                                            系列设定
                                        </Button>
                                    </Link>
                                </>
                            )}
                        </div>
                    </EpisodeHeader>
                </div>
            </div>

            <main className="flex-1 flex overflow-hidden relative bg-slate-950/5">
                <div className="flex-1 flex flex-col overflow-hidden p-4">
                    <div className="flex-1 overflow-hidden rounded-2xl border border-border/60 bg-background shadow-sm">
                        <StoryEditor
                            storyEditor={storyEditor}
                            hasParsed={hasParsed}
                            episodeId={episodeId}
                            characterCount={characterCount}
                            sceneCount={sceneCount}
                            scenes={scenes}
                            locations={locations.locations}
                            onInspectLocation={handleInspectLocation}
                            onInspectCharacter={handleInspectCharacter}
                            onInspectItem={handleInspectItem}
                            characters={characters.characters}
                            items={items.items}
                            itemCount={itemCount}
                            panelCount={panelCount}
                            seriesId={episode?.seriesId || null}
                        />
                    </div>
                </div>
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
