import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Textarea } from "@/components/ui";
import { StoryEditorToolbar } from "./StoryEditorToolbar";
import { SmartAssistant } from "./SmartAssistant";
import { StoryPreview } from "./StoryPreview";
import { InlineSceneMarker } from "./InlineSceneMarker";
import { cn } from "@/lib/infra/utils";
import { STORY_EDITOR_PLACEHOLDER } from "@/constants/storyEditor";
import { detectSceneBoundaries, getLineOffset } from "@/lib/story/sceneDetection";
import type { useStoryEditor } from "@/hooks/useStoryEditor";
import type { EpisodeLocation } from "@/types/episode";
import type { useScenes } from "@/hooks/useScenes";
import { SceneList } from "@/components/episode/SceneList";
import { ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";

interface StoryEditorProps {
    storyEditor: ReturnType<typeof useStoryEditor>;
    hasParsed: boolean;
    episodeId: string;
    characterCount: number;
    sceneCount: number;
    scenes: ReturnType<typeof useScenes>;
    locations?: EpisodeLocation[]; // Added locations prop
}

export type StoryViewMode = "text" | "enhanced";

export function StoryEditor({
    storyEditor,
    hasParsed,
    episodeId,
    characterCount,
    sceneCount,
    scenes,
    locations = [], // Default to empty array
}: StoryEditorProps) {
    // Track expanded scene markers
    const [expandedScenes, setExpandedScenes] = useState<Set<string>>(new Set());
    const [viewMode, setViewMode] = useState<StoryViewMode>("enhanced");

    // Editor state
    const [isRightPanelCollapsed, setIsRightPanelCollapsed] = useState(false);

    // Ref for textarea
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    
    // Debounced story text for height calculation optimization
    const debouncedStoryText = useDebounce(storyEditor.storyText, 150);

    // Detect scene boundaries in the text
    const sceneBoundaries = useMemo(() => {
        if (!hasParsed || !scenes.scenes.length || !storyEditor.storyText) {
            return [];
        }
        return detectSceneBoundaries(storyEditor.storyText, scenes.scenes);
    }, [hasParsed, scenes.scenes, storyEditor.storyText]);

    // Optimized height calculation with debouncing
    const updateTextareaHeight = useCallback(() => {
        if (textareaRef.current && !storyEditor.isFullscreen) {
            const textarea = textareaRef.current;
            textarea.style.height = 'auto';
            textarea.style.height = `${Math.max(window.innerHeight - 300, textarea.scrollHeight)}px`;
        }
    }, [storyEditor.isFullscreen]);

    // Update height when debounced text changes (optimized)
    useEffect(() => {
        updateTextareaHeight();
    }, [debouncedStoryText, updateTextareaHeight, storyEditor.isFullscreen]);

    const toggleSceneExpansion = (sceneId: string) => {
        setExpandedScenes(prev => {
            const next = new Set(prev);
            if (next.has(sceneId)) {
                next.delete(sceneId);
            } else {
                next.add(sceneId);
            }
            return next;
        });
    };

    // Router for navigation
    const router = useRouter();

    // Handle scene navigation - jump to panels page
    const handleSceneClick = useCallback((sceneId: string) => {
        // Navigate to panels page with scene highlight
        router.push(`/episodes/${episodeId}/panels?highlightScene=${sceneId}`);
    }, [router, episodeId]);

    // Use enhanced view based on view mode
    const isEnhancedView = viewMode === "enhanced";

    return (
        <div className={cn(
            "flex-1 flex flex-col h-full transition-all duration-300 ease-in-out relative z-0 min-w-0",
            "story-editor-container",
            storyEditor.isFullscreen && "fixed inset-0 z-50 bg-background"
        )}>
            <StoryEditorToolbar
                episodeId={episodeId}
                storyEditor={storyEditor}
                hasParsed={hasParsed}
                characterCount={characterCount}
                sceneCount={sceneCount}
                viewMode={viewMode}
                setViewMode={setViewMode}
            />

            <div className="flex-1 flex overflow-hidden">
                {/* Center: Text Editor */}
                <div className="flex-1 relative overflow-y-auto custom-scrollbar">
                    <div className={cn(
                        "max-w-[70ch] mx-auto px-12 py-8 relative",
                        storyEditor.isPreviewMode && "animate-in fade-in duration-200"
                    )}>
                        {!storyEditor.isPreviewMode ? (
                            <>
                                {/* Scene Markers Overlay */}
                                {hasParsed && sceneBoundaries.length > 0 && (
                                    <div className="absolute inset-0 pointer-events-none z-10">
                                        <div className="relative">
                                            {sceneBoundaries.map((boundary) => {
                                                const scene = scenes.scenes.find(s => s.id === boundary.sceneId);
                                                if (!scene) return null;

                                                return (
                                                    <div
                                                        key={boundary.sceneId}
                                                        className="pointer-events-auto"
                                                        style={{
                                                            position: 'absolute',
                                                            top: `${getLineOffset(boundary.line, 24)}px`,
                                                            left: 0,
                                                            right: 0,
                                                            marginBottom: '8px',
                                                        }}
                                                    >
                                                        <InlineSceneMarker
                                                            scene={scene}
                                                            isExpanded={expandedScenes.has(boundary.sceneId)}
                                                            onToggleExpand={() => toggleSceneExpansion(boundary.sceneId)}
                                                        />
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                <Textarea
                                    ref={(ref) => {
                                        textareaRef.current = ref;
                                        if (ref) {
                                            updateTextareaHeight();
                                        }
                                    }}
                                    value={storyEditor.storyText}
                                    onChange={(e) => {
                                        storyEditor.setStoryText(e.target.value);
                                        // Height will be updated via debounced effect for better performance
                                    }}
                                    placeholder={STORY_EDITOR_PLACEHOLDER}
                                    className={cn(
                                        "w-full resize-none border-0 focus-visible:ring-0 p-0",
                                        "bg-transparent placeholder:text-muted-foreground/40",
                                        "story-editor-text relative z-0",
                                        "!text-base !leading-[1.8] !tracking-wider",
                                        storyEditor.isFullscreen ? "h-full min-h-[calc(100vh-12rem)]" : "overflow-hidden"
                                    )}
                                    style={!storyEditor.isFullscreen ? { minHeight: '600px' } : undefined}
                                    disabled={storyEditor.isParsing}
                                    spellCheck={false}
                                />
                            </>
                        ) : (
                            <StoryPreview storyText={storyEditor.storyText} />
                        )}
                    </div>
                </div>

                {/* Right: Scene List (Unified Sidebar) - Only in Enhanced Mode */}
                {isEnhancedView && (
                    <>
                        {!isRightPanelCollapsed ? (
                            <div className="w-[400px] flex flex-col border-l bg-background">
                                <div className="h-10 px-3 flex items-center justify-between border-b bg-muted/10">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-medium text-muted-foreground">
                                            场景列表 {scenes.scenes.length > 0 && <span className="text-foreground/60">({scenes.scenes.length})</span>}
                                        </span>
                                        {scenes.badge}
                                    </div>
                                    <button
                                        onClick={() => setIsRightPanelCollapsed(true)}
                                        className="p-1 hover:bg-muted/50 rounded text-muted-foreground"
                                    >
                                        <ChevronRight className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                                <div className="flex-1 overflow-y-auto p-3 custom-scrollbar">
                                    {/* Unified Scene List (Visual + Edit + Generate) */}
                                    {scenes.scenes.length === 0 ? (
                                        <div className="h-full flex flex-col items-center justify-center text-muted-foreground text-sm p-4 text-center">
                                            <div className="h-12 w-12 rounded-full bg-muted/50 flex items-center justify-center mb-3">
                                                <Eye className="h-6 w-6 text-muted-foreground/40" />
                                            </div>
                                            <p className="text-xs">
                                                解析剧本后，此处将显示场景列表<br />
                                                支持编辑场景、生成参考图和预览分镜
                                            </p>
                                        </div>
                                    ) : (
                                        <SceneList
                                            scenes={scenes.scenes}
                                            editingId={scenes.editingScene}
                                            savingId={scenes.savingScene}
                                            generatingRefId={scenes.generatingSceneRef}
                                            onEdit={scenes.setEditingScene}
                                            onCancel={scenes.handleCancelEdit}
                                            onSave={scenes.handleSaveScene}
                                            onChange={scenes.handleSceneChange}
                                            hasChanges={scenes.hasSceneChanges}
                                            onGenerateRef={scenes.handleGenerateSceneRef}
                                            onConfirmRef={scenes.handleConfirmSceneRef}
                                            onImageClick={handleSceneClick}
                                            locations={locations}
                                            episodeId={episodeId}
                                        />
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="w-8 border-l bg-muted/5 flex items-center justify-center cursor-pointer hover:bg-muted/10" onClick={() => setIsRightPanelCollapsed(false)}>
                                <button
                                    className="p-1 hover:bg-muted/50 rounded"
                                    title="展开场景面板"
                                >
                                    <ChevronLeft className="w-4 h-4 text-muted-foreground" />
                                </button>
                            </div>
                        )}
                    </>
                )}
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
