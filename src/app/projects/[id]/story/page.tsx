"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { ToastContainer, useToast, LoadingSpinner, CollapsedSidebarToggle } from "@/components/ui";
import { ProjectHeader } from "@/components/project";
import { TaskQueuePanel } from "@/components/project/TaskQueuePanel";
import { StoryEditor } from "@/components/project/StoryEditor";
import { CharacterSidebar } from "@/components/project/CharacterSidebar";
import { SceneSidebar } from "@/components/project/SceneSidebar";
import { CharacterImageModal } from "@/components/project/CharacterImageModal";
import { SceneImageModal } from "@/components/project/SceneImageModal";
import { NewAssetsPromotionPanel } from "@/components/project/NewAssetsPromotionPanel";
import { useStoryEditor } from "@/hooks/useStoryEditor";
import { useCharacters } from "@/hooks/useCharacters";
import { useScenes } from "@/hooks/useScenes";
import { useProject } from "@/hooks/useProject";
import { useParseResultSync } from "@/hooks/useParseResultSync";

interface StoryPageProps {
    params: Promise<{ id: string }>;
}


export default function StoryPage({ params }: StoryPageProps) {
    const router = useRouter();
    const { id: projectId } = use(params);
    const toast = useToast();

    const [expandedImage, setExpandedImage] = useState<string | null>(null);
    const [expandedSceneId, setExpandedSceneId] = useState<string | null>(null);
    const [isSceneSidebarOpen, setIsSceneSidebarOpen] = useState(true);
    const [isCharacterSidebarOpen, setIsCharacterSidebarOpen] = useState(true);
    const [taskLastUpdate, setTaskLastUpdate] = useState<number>(0);
    const [isSyncingSeries, setIsSyncingSeries] = useState(false);

    // New assets from parsing (for promotion to series)
    interface NewAsset { id: string; name: string; description?: string | null; }
    const [newCharacters, setNewCharacters] = useState<NewAsset[]>([]);
    const [newScenes, setNewScenes] = useState<NewAsset[]>([]);
    const [showNewAssetsPanel, setShowNewAssetsPanel] = useState(false);

    const { project, isLoading, refreshProject } = useProject({ projectId });

    const characters = useCharacters({
        projectId,
        initialCharacters: project?.characters || [],
        onUpdate: refreshProject,
        setTaskLastUpdate,
    });

    const scenes = useScenes({
        projectId,
        initialScenes: project?.story?.scenes || [],
        onUpdate: refreshProject,
        setTaskLastUpdate,
    });

    const { setParseResult, hasParsed } = useParseResultSync({
        characters,
        scenes,
    });

    useEffect(() => {
        if (project && (project.characters?.length || project.story?.scenes?.length)) {
            setParseResult({
                characters: project.characters,
                story: { scenes: project.story?.scenes }
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [project]);

    const storyEditor = useStoryEditor({
        projectId,
        initialText: project?.story?.rawText || "",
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
        },
    });

    const handleContinue = () => {
        router.push(`/projects/${projectId}/panels`);
    };

    const handleSyncSeries = async () => {
        if (!project?.seriesId) {
            toast.error("项目未关联系列");
            return;
        }

        setIsSyncingSeries(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/sync-series`, {
                method: "POST",
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.message || "同步失败");
            }

            const syncedCount = (data.charactersCreated || 0) + (data.charactersLinked || 0);
            const baselineCount = data.baselinesSynced?.length || 0;
            toast.success(`同步完成：${syncedCount} 个角色，${baselineCount} 项设置`);
            refreshProject();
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
            <ToastContainer toasts={toast.toasts} onClose={toast.removeToast} />
            <ProjectHeader
                projectId={projectId}
                projectName={project?.name}
                seriesId={project?.series?.id}
                seriesName={project?.series?.name}
            />

            <main className="flex-1 flex overflow-hidden relative">
                {isCharacterSidebarOpen ? (
                    <CharacterSidebar
                        characters={characters}
                        hasParsed={hasParsed}
                        onImageClick={setExpandedImage}
                        ttsModel={project?.ttsModel}
                        onCollapse={() => setIsCharacterSidebarOpen(false)}
                    />
                ) : (
                    <CollapsedSidebarToggle
                        side="left"
                        onClick={() => setIsCharacterSidebarOpen(true)}
                        label="展开角色列表"
                    />
                )}

                <StoryEditor
                    storyEditor={storyEditor}
                    hasParsed={hasParsed}
                    projectId={projectId}
                    projectName={project?.name}
                    seriesId={project?.seriesId || null}
                    seriesName={project?.series?.name}
                    episodeNumber={project?.episodeNumber || null}
                    characterCount={characters.characters.length}
                    sceneCount={scenes.scenes.length}
                    onSyncSeries={handleSyncSeries}
                    isSyncingSeries={isSyncingSeries}
                />

                {isSceneSidebarOpen ? (
                    <SceneSidebar
                        scenes={scenes}
                        characters={characters}
                        hasParsed={hasParsed}
                        onContinue={handleContinue}
                        onCollapse={() => setIsSceneSidebarOpen(false)}
                        onImageClick={setExpandedSceneId}
                    />
                ) : (
                    <CollapsedSidebarToggle
                        side="right"
                        onClick={() => setIsSceneSidebarOpen(true)}
                        label="展开场景大纲"
                    />
                )}
            </main>

            {/* Task Queue */}
            <TaskQueuePanel
                projectId={projectId}
                lastUpdate={taskLastUpdate}
                placement="floating"
                id="story-task-queue"
                onTaskComplete={(task) => {
                    // Refresh project data when a task completes (e.g., character reference image)
                    if (task.status === 'SUCCEEDED') {
                        refreshProject();
                    }
                }}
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
                    seriesId={project?.seriesId || null}
                    newCharacters={newCharacters}
                    newScenes={newScenes}
                    onDismiss={() => setShowNewAssetsPanel(false)}
                    onPromoteComplete={refreshProject}
                />
            )}
        </div>
    );
}
