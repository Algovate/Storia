"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { ToastContainer, useToast, LoadingSpinner } from "@/components/ui";
import { ProjectHeader } from "@/components/project";
import { StoryEditor } from "@/components/project/StoryEditor";
import { CharacterSidebar } from "@/components/project/CharacterSidebar";
import { SceneSidebar } from "@/components/project/SceneSidebar";
import { CharacterImageModal } from "@/components/project/CharacterImageModal";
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
                <CharacterSidebar
                    characters={characters}
                    hasParsed={hasParsed}
                    onImageClick={setExpandedImage}
                    ttsModel={project?.ttsModel}
                />

                <StoryEditor
                    storyEditor={storyEditor}
                    hasParsed={hasParsed}
                />

                <SceneSidebar
                    scenes={scenes}
                    characters={characters}
                    hasParsed={hasParsed}
                    onContinue={handleContinue}
                />
            </main>

            <CharacterImageModal
                characters={characters.characters}
                currentCharacterId={expandedImage}
                onClose={() => setExpandedImage(null)}
                onNavigate={setExpandedImage}
            />
        </div>
    );
}
