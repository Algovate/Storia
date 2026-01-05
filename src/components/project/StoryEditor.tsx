"use client";

import { Textarea } from "@/components/ui";
import { StoryEditorToolbar } from "./StoryEditorToolbar";
import { SmartAssistant } from "./SmartAssistant";
import { StoryPreview } from "./StoryPreview";
import { StoryWorkshopHeader } from "./StoryWorkshopHeader";
import { cn } from "@/lib/utils";
import { STORY_EDITOR_PLACEHOLDER } from "@/constants/storyEditor";
import type { useStoryEditor } from "@/hooks/useStoryEditor";

interface StoryEditorProps {
    storyEditor: ReturnType<typeof useStoryEditor>;
    hasParsed: boolean;
    projectId: string;
    projectName?: string;
    seriesId?: string | null;
    seriesName?: string | null;
    episodeNumber?: number | null;
    characterCount: number;
    sceneCount: number;
    onSyncSeries?: () => void;
    isSyncingSeries?: boolean;
}

export function StoryEditor({
    storyEditor,
    hasParsed,
    projectId,
    projectName,
    seriesId,
    seriesName,
    episodeNumber,
    characterCount,
    sceneCount,
    onSyncSeries,
    isSyncingSeries,
}: StoryEditorProps) {
    return (
        <div className={cn(
            "flex-1 flex flex-col h-full bg-background transition-all duration-300 ease-in-out relative z-0 min-w-0",
            storyEditor.isFullscreen && "fixed inset-0 z-50"
        )}>
            <StoryWorkshopHeader
                projectId={projectId}
                projectName={projectName}
                seriesId={seriesId}
                seriesName={seriesName}
                episodeNumber={episodeNumber}
                characterCount={characterCount}
                sceneCount={sceneCount}
                wordCount={storyEditor.wordCount}
                paragraphCount={storyEditor.paragraphCount}
                recommendedMin={storyEditor.recommendedMin}
                recommendedMax={storyEditor.recommendedMax}
                hasParsed={hasParsed}
                isParsing={storyEditor.isParsing}
                onSyncSeries={onSyncSeries}
                isSyncingSeries={isSyncingSeries}
            />
            <StoryEditorToolbar
                storyEditor={storyEditor}
                hasParsed={hasParsed}
            />

            {/* Editor Canvas */}
            <div className="flex-1 overflow-y-auto relative no-scrollbar">
                <div className={cn(
                    "max-w-[80ch] mx-auto py-6 px-6 min-h-full",
                    storyEditor.isPreviewMode && "animate-in fade-in duration-200"
                )}>
                    {!storyEditor.isPreviewMode ? (
                        <Textarea
                            value={storyEditor.storyText}
                            onChange={(e) => storyEditor.setStoryText(e.target.value)}
                            placeholder={STORY_EDITOR_PLACEHOLDER}
                            className="w-full h-full min-h-[calc(100vh-12rem)] resize-none border-0 focus-visible:ring-0 p-0 text-base leading-relaxed text-foreground/90 bg-transparent placeholder:text-muted-foreground/40 font-serif"
                            disabled={storyEditor.isParsing}
                            spellCheck={false}
                        />
                    ) : (
                        <StoryPreview storyText={storyEditor.storyText} />
                    )}
                </div>
            </div>

            <SmartAssistant
                isOpen={storyEditor.isSmartAssistantOpen}
                onClose={() => storyEditor.setIsSmartAssistantOpen(false)}
                prompt={storyEditor.smartPrompt}
                onPromptChange={storyEditor.setSmartPrompt}
                isGenerating={storyEditor.isGeneratingStory}
                onGenerate={storyEditor.handleSmartGenerate}
                hasStoryText={!!storyEditor.storyText.trim()}
                selectedGenre={storyEditor.selectedGenre}
                onGenreChange={storyEditor.setSelectedGenre}
                selectedLength={storyEditor.selectedLength}
                onLengthChange={storyEditor.setSelectedLength}
            />

        </div>
    );
}
