import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Textarea } from "@/components/ui";
import { StoryEditorToolbar } from "./StoryEditorToolbar";
import { SmartAssistant } from "./SmartAssistant";
import { cn } from "@/lib/infra/utils";
import { STORY_EDITOR_PLACEHOLDER } from "@/constants/storyEditor";
import type { useStoryEditor } from "@/hooks/useStoryEditor";
import type { EpisodeLocation, Character, EpisodeItem } from "@/types/episode";
import type { useScenes } from "@/hooks/useScenes";
import { SceneList } from "@/components/episode/SceneList";
import { ChevronLeft, ChevronRight, Eye, Wand2 } from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { DryRunDialog, type DryRunResult } from "@/components/common/DryRunDialog";
import { ScriptViewer } from "./ScriptViewer";

interface StoryEditorProps {
    storyEditor: ReturnType<typeof useStoryEditor>;
    hasParsed: boolean;
    episodeId: string;
    characterCount: number;
    sceneCount: number;
    scenes: ReturnType<typeof useScenes>;
    locations?: EpisodeLocation[];
    onInspectLocation?: (locationId: string) => void;
    onInspectCharacter?: (characterId: string) => void;
    onInspectItem?: (itemId: string) => void;
    characters?: Character[];
    items?: EpisodeItem[];
    seriesId?: string | null;
}

export type StoryViewMode = "text" | "enhanced";

export function StoryEditor({
    storyEditor,
    hasParsed,
    episodeId,
    characterCount,
    sceneCount,
    scenes,
    locations = [],
    onInspectLocation,
    onInspectCharacter,
    onInspectItem,
    characters = [],
    items = [],
    seriesId,
}: StoryEditorProps) {
    // Mode: "text" = Script Preview (Formatted), "enhanced" = Editor (Raw)
    // Renaming might be confusing, but checking Toolbar implementation:
    // "text" often implies raw, but here we want to distinguish.
    // Let's stick to "enhanced" as the Editor (default) and "text" as Script Preview?
    // Actually, "enhanced" usually means the rich UI.
    // Let's check how it was initialized: `useState<StoryViewMode>("enhanced")`
    // I will interpret "enhanced" as the Writing/Editing mode (current default)
    // and "text" as the Script Preview mode (formatted view).
    // Or maybe I should rename for clarity: "editor" | "preview"
    // To minimize breakage, I'll stick to types but maybe rename visually.
    // Let's re-examine `StoryEditorToolbar` usage.
    const [viewMode, setViewMode] = useState<StoryViewMode>("enhanced");

    // Editor state
    const [isRightPanelCollapsed, setIsRightPanelCollapsed] = useState(false);

    // Dry Run state
    const [isDryRunOpen, setIsDryRunOpen] = useState(false);
    const [isDryRunLoading, setIsDryRunLoading] = useState(false);
    const [dryRunData, setDryRunData] = useState<DryRunResult | null>(null);

    // Ref for textarea
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);

    // Debounced story text for height calculation optimization
    const debouncedStoryText = useDebounce(storyEditor.storyText, 150);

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

    // Router for navigation
    const router = useRouter();

    // Handle scene navigation - jump to panels page
    const handleSceneClick = useCallback((sceneId: string) => {
        router.push(`/episodes/${episodeId}/panels?highlightScene=${sceneId}`);
    }, [router, episodeId]);

    // Handle dry run for scene reference
    const handleDryRunSceneRef = useCallback(async (sceneId: string) => {
        setIsDryRunOpen(true);
        setIsDryRunLoading(true);
        try {
            const result = await scenes.handleDryRunSceneRef(sceneId);
            if (result) {
                setDryRunData(result as DryRunResult);
            } else {
                setDryRunData({ error: "预览失败" });
            }
        } catch (err) {
            setDryRunData({ error: err instanceof Error ? err.message : "预览失败" });
        } finally {
            setIsDryRunLoading(false);
        }
    }, [scenes]);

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
                {/* Center: Text Editor or Script Viewer */}
                <div className="flex-1 relative overflow-y-auto custom-scrollbar">
                    {viewMode === "text" ? (
                        <ScriptViewer
                            scriptText={storyEditor.scriptPreview?.storySummary || ""}
                            className="bg-muted/10 min-h-full"
                        />
                    ) : (
                        <div className={cn(
                            "max-w-[70ch] mx-auto px-8 md:px-12 py-8 relative"
                        )}>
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
                        </div>
                    )}
                </div>

                {/* Right: Scene List Panel */}
                {!isRightPanelCollapsed ? (
                    <div className="w-[560px] lg:w-[720px] flex flex-col border-l bg-background">
                        {/* Panel Header */}
                        <div className="h-12 px-4 flex items-center justify-between border-b bg-muted/5">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-foreground">
                                    场景列表
                                </span>
                                {scenes.scenes.length > 0 && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">
                                        {scenes.scenes.length}
                                    </span>
                                )}
                                {scenes.badge}
                            </div>
                            <button
                                onClick={() => setIsRightPanelCollapsed(true)}
                                className="p-1.5 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground transition-colors"
                                title="收起面板"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Panel Content */}
                        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                            {scenes.scenes.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
                                    <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center mb-4">
                                        <Wand2 className="h-8 w-8 text-primary/40" />
                                    </div>
                                    <h4 className="font-medium text-foreground mb-2">还没有场景</h4>
                                    <p className="text-sm text-muted-foreground leading-relaxed">
                                        点击工具栏的<span className="text-primary font-medium mx-0.5">「拆解场景」</span>按钮，<br />
                                        AI 将自动将剧本分解为场景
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
                                    onDryRunRef={handleDryRunSceneRef}
                                    onConfirmRef={scenes.handleConfirmSceneRef}
                                    onImageClick={handleSceneClick}
                                    locations={locations}
                                    episodeId={episodeId}
                                    onInspectLocation={onInspectLocation}
                                    onInspectCharacter={onInspectCharacter}
                                    onInspectItem={onInspectItem}
                                    characters={characters}
                                    items={items}
                                    seriesId={seriesId}
                                />
                            )}
                        </div>
                    </div>
                ) : (
                    /* Collapsed Panel */
                    <div
                        className="w-10 border-l bg-muted/5 flex items-center justify-center cursor-pointer hover:bg-muted/10 transition-colors"
                        onClick={() => setIsRightPanelCollapsed(false)}
                    >
                        <button
                            className="p-1.5 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground"
                            title="展开场景面板"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                    </div>
                )}
            </div>

            {/* Smart Assistant - Floating Panel */}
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

            {/* Dry Run Dialog */}
            <DryRunDialog
                open={isDryRunOpen}
                onOpenChange={setIsDryRunOpen}
                data={dryRunData}
                isLoading={isDryRunLoading}
            />

        </div>
    );
}
