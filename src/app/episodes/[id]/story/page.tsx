"use client";

import { use } from "react";
import Link from "next/link";
import { LoadingSpinner, Button } from "@/components/ui";
import { RefreshCw, Sparkles, Library, Clapperboard } from "lucide-react";
import { EpisodeHeader, DirectorDialog } from "@/components/episode";
import { TaskQueueMiniBar } from "@/components/episode/TaskQueueMiniBar";
import { StoryEditor } from "@/components/episode/StoryEditor";
import { CharacterImageModal } from "@/components/episode/CharacterImageModal";
import { SceneImageModal } from "@/components/episode/SceneImageModal";
import { NewAssetsPromotionPanel } from "@/components/episode/NewAssetsPromotionPanel";
import { ReferenceImageGuide } from "@/components/episode/ReferenceImageGuide";
import { ResourceLibraryDialog } from "@/components/episode/resources/ResourceLibraryDialog";

import { useStoryPageData } from "@/hooks/useStoryPageData";
import { useDirectorActionMode } from "@/hooks/useDirectorActionMode";

interface StoryPageProps {
    params: Promise<{ id: string }>;
}

export default function StoryPage({ params }: StoryPageProps) {
    const { id: episodeId } = use(params);

    const {
        episode,
        isLoading,
        characters,
        scenes,
        locations,
        items,
        storyEditor,
        hasParsed,
        counts,
        state,
        actions
    } = useStoryPageData(episodeId);

    const {
        isDirectorDialogOpen,
        setIsDirectorDialogOpen,
        handleInsertPanel
    } = useDirectorActionMode({
        episodeId,
        panels: episode?.panels,
        refreshEpisode: actions.refreshEpisode
    });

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
                        onNameUpdate={actions.handleNameUpdate}
                        center={
                            <TaskQueueMiniBar
                                episodeId={episodeId}
                                lastUpdate={state.taskLastUpdate}
                                id="story-task-queue-mini"
                                onTaskComplete={(task) => {
                                    if (task.status === 'SUCCEEDED') {
                                        actions.refreshEpisode();
                                    }
                                }}
                            />
                        }
                    >
                        {/* Series Actions */}
                        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2 py-1">
                            <Button
                                size="sm"
                                variant="ghost"
                                type="button"
                                onClick={() => setIsDirectorDialogOpen(true)}
                                className="text-white hover:bg-white/10 mr-1"
                            >
                                <Clapperboard className="mr-1.5 h-4 w-4 text-emerald-400" />
                                导演检查
                            </Button>
                            <Button
                                size="sm"
                                variant="ghost"
                                type="button"
                                onClick={() => actions.setIsResourceLibraryOpen(true)}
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
                                        onClick={actions.handleSyncSeries}
                                        disabled={state.isSyncingSeries}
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
                            characterCount={counts.character}
                            sceneCount={counts.scene}
                            scenes={scenes}
                            locations={locations.locations}
                            onInspectLocation={actions.handleInspectLocation}
                            onInspectCharacter={actions.handleInspectCharacter}
                            onInspectItem={actions.handleInspectItem}
                            characters={characters.characters}
                            items={items.items}
                            itemCount={counts.item}
                            panelCount={counts.panel}
                            shotCount={counts.shot}
                            seriesId={episode?.seriesId || null}
                        />
                    </div>
                </div>
            </main>

            <ResourceLibraryDialog
                isOpen={state.isResourceLibraryOpen}
                onOpenChange={(open) => {
                    actions.setIsResourceLibraryOpen(open);
                    if (!open) {
                        actions.setInspectLocationId(null);
                        actions.setInspectCharacterId(null);
                        actions.setInspectItemId(null);
                    }
                }}
                episodeId={episodeId}
                seriesId={episode?.seriesId || null}
                locations={locations.locations}
                onAddLocation={locations.handleAddLocation}
                onUpdateLocation={locations.handleUpdateLocation}
                onDeleteLocation={locations.handleDeleteLocation}
                onRefreshLocations={locations.fetchLocations}
                characters={characters}
                items={items.items}
                onAddItem={items.handleAddItem}
                onUpdateItem={items.handleUpdateItem}
                onDeleteItem={items.handleDeleteItem}
                onRefreshItems={items.fetchItems}
                highlightId={state.inspectLocationId}
                highlightCharacterId={state.inspectCharacterId}
                highlightItemId={state.inspectItemId}
                ttsModel={episode?.ttsModel}
            />

            <CharacterImageModal
                characters={characters.characters}
                currentCharacterId={state.expandedImage}
                onClose={() => actions.setExpandedImage(null)}
                onNavigate={actions.setExpandedImage}
            />

            <SceneImageModal
                scenes={scenes.scenes}
                currentSceneId={state.expandedSceneId}
                onClose={() => actions.setExpandedSceneId(null)}
                onNavigate={actions.setExpandedSceneId}
            />

            <DirectorDialog
                isOpen={isDirectorDialogOpen}
                onOpenChange={setIsDirectorDialogOpen}
                episodeId={episodeId}
                panels={episode?.panels}
                onInsertPanel={handleInsertPanel}
            />

            {/* New Assets Promotion Panel */}
            {state.showNewAssetsPanel && (
                <NewAssetsPromotionPanel
                    seriesId={episode?.seriesId || null}
                    newCharacters={state.newCharacters}
                    newScenes={state.newScenes}
                    onDismiss={() => actions.setShowNewAssetsPanel(false)}
                    onPromoteComplete={actions.refreshEpisode}
                />
            )}

            {/* Reference Image Guide */}
            {state.showReferenceGuide && state.referenceStatus && (
                <ReferenceImageGuide
                    episodeId={episodeId}
                    referenceStatus={state.referenceStatus}
                    onDismiss={() => actions.setShowReferenceGuide(false)}
                    onGenerateComplete={actions.refreshEpisode}
                />
            )}
        </div>
    );
}
