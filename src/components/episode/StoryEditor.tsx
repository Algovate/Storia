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
import { ResourceStatsSummary } from "./resources/ResourceStatsSummary";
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
    itemCount?: number;
    panelCount?: number;
    shotCount?: number;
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
    itemCount,
    panelCount,
    shotCount,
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
    const [isEditorHeaderCollapsed, setIsEditorHeaderCollapsed] = useState(false);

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
            <div className="border-b border-border/60 bg-slate-50/80">
                <StoryEditorToolbar
                    episodeId={episodeId}
                    storyEditor={storyEditor}
                    hasParsed={hasParsed}
                    characterCount={characterCount}
                    sceneCount={sceneCount}
                    viewMode={viewMode}
                    setViewMode={setViewMode}
                />
            </div>

            <div className="flex-1 flex overflow-hidden">
                {/* Center: Text Editor or Script Viewer */}
                <div className="flex-1 relative overflow-y-auto custom-scrollbar">
                    {!isEditorHeaderCollapsed && (
                        <div className="sticky top-0 z-10 border-b border-border/60 bg-background/90 dark:bg-background/95 px-6 py-3 backdrop-blur">
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">编辑模式</div>
                                    <div className="text-sm font-semibold text-foreground">{viewMode === "text" ? "脚本预览" : "剧本编辑"}</div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="text-xs text-muted-foreground">字数 {storyEditor.storyText.length}</div>
                                    <button
                                        type="button"
                                        onClick={() => setIsEditorHeaderCollapsed(true)}
                                        className="p-1 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground transition-colors"
                                        title="隐藏头部"
                                    >
                                        <ChevronRight className="w-3 h-3" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                    {isEditorHeaderCollapsed && (
                        <div className="sticky top-0 z-10 flex items-center justify-end px-2 py-1">
                            <button
                                type="button"
                                onClick={() => setIsEditorHeaderCollapsed(false)}
                                className="p-1 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground transition-colors"
                                title="显示头部"
                            >
                                <ChevronLeft className="w-3 h-3" />
                            </button>
                        </div>
                    )}
                    {viewMode === "text" ? (
                        <ScriptViewer
                            scriptText={storyEditor.scriptPreview?.storySummary || ""}
                            className="min-h-full"
                        />
                    ) : (
                        <div className={cn(
                            "max-w-[70ch] mx-auto px-8 md:px-12 py-10 relative"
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
                                    "bg-transparent placeholder:text-muted-foreground/60 dark:placeholder:text-muted-foreground/50",
                                    "story-editor-text relative z-0 text-foreground",
                                    "!text-[15px] !leading-[1.95] !tracking-wide font-serif",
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
                    <div className="w-[560px] lg:w-[720px] flex flex-col border-l border-border/60 bg-background">
                        {/* Panel Header */}
                        <div className="px-4 py-2.5 border-b border-border/60 bg-background/80 dark:bg-background/90">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                    <span className="text-sm font-medium text-foreground whitespace-nowrap">
                                        场景列表
                                    </span>
                                    <ResourceStatsSummary
                                        characterCount={characterCount}
                                        sceneCount={sceneCount}
                                        panelCount={panelCount}
                                        shotCount={shotCount}
                                        itemCount={itemCount}
                                        itemsLength={items.length}
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsRightPanelCollapsed(true)}
                                    className="p-1.5 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
                                    title="收起面板"
                                >
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Panel Content */}
                        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                            {scenes.scenes.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
                                    <div className="relative overflow-hidden rounded-3xl border border-emerald-200/40 dark:border-emerald-700/40 bg-emerald-50/70 dark:bg-emerald-900/20 px-8 py-10 text-center">
                                        <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-300/30 dark:bg-emerald-500/20 blur-3xl" />
                                        <div className="absolute left-[-40px] bottom-[-40px] h-40 w-40 rounded-full bg-slate-300/40 dark:bg-slate-600/30 blur-3xl" />
                                        <div className="relative space-y-4">
                                            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/70 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                                                <Wand2 className="h-7 w-7" />
                                            </div>
                                            <div>
                                                <h4 className="text-base font-semibold text-foreground">还没有场景</h4>
                                                <p className="text-sm text-muted-foreground dark:text-muted-foreground/90 leading-relaxed mt-2">
                                                    点击工具栏的<span className="text-emerald-700 dark:text-emerald-400 font-semibold mx-0.5">「拆解场景」</span>按钮，
                                                    系统将自动将剧本分解为场景。
                                                </p>
                                            </div>
                                        </div>
                                    </div>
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

                                    // onConfirmRef removed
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
                        className="w-12 border-l border-border/60 bg-background/80 dark:bg-background/90 flex items-center justify-center cursor-pointer hover:bg-muted transition-colors"
                        onClick={() => setIsRightPanelCollapsed(false)}
                    >
                        <button
                            type="button"
                            className="h-9 w-9 rounded-full border border-border/60 bg-background/80 text-muted-foreground hover:text-foreground hover:bg-white transition-colors flex items-center justify-center shadow-sm"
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
