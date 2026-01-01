"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { ToastContainer, useToast, LoadingSpinner } from "@/components/ui";
import { ProjectHeader } from "@/components/project";
import { StoryEditor } from "@/components/project/StoryEditor";
import { CharacterSidebar } from "@/components/project/CharacterSidebar";
import { SceneSidebar } from "@/components/project/SceneSidebar";
import { CharacterImageModal } from "@/components/project/CharacterImageModal";
import { SceneImageModal } from "@/components/project/SceneImageModal";
import { ChevronLeft, ChevronRight } from "lucide-react";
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

    const { project, isLoading, refreshProject } = useProject({ projectId });

    const characters = useCharacters({
        projectId,
        initialCharacters: project?.characters || [],
        onUpdate: refreshProject,
    });

    const scenes = useScenes({
        projectId,
        initialScenes: project?.story?.scenes || [],
        onUpdate: refreshProject,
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
        },
    });

    const handleContinue = () => {
        router.push(`/projects/${projectId}/panels`);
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
            <ProjectHeader projectId={projectId} projectName={project?.name} />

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
                    <div className="w-10 border-r bg-muted/10 flex items-center justify-center shrink-0">
                        <button
                            type="button"
                            onClick={() => setIsCharacterSidebarOpen(true)}
                            className="h-8 w-8 rounded-md border border-border/60 bg-background/70 text-muted-foreground hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                            aria-label="展开角色列表"
                            title="展开角色列表"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </button>
                    </div>
                )}

                <StoryEditor
                    storyEditor={storyEditor}
                    hasParsed={hasParsed}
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
                    <div className="w-10 border-l bg-muted/10 flex items-center justify-center shrink-0">
                        <button
                            type="button"
                            onClick={() => setIsSceneSidebarOpen(true)}
                            className="h-8 w-8 rounded-md border border-border/60 bg-background/70 text-muted-foreground hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                            aria-label="展开场景大纲"
                            title="展开场景大纲"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </button>
                    </div>
                )}
            </main>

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
        </div>
    );
}
