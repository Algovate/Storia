"use client";

import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { Textarea } from "@/components/ui";
import { StoryEditorToolbar } from "./StoryEditorToolbar";
import { SmartAssistant } from "./SmartAssistant";
import { StoryPreview } from "./StoryPreview";
import { InlineSceneMarker } from "./InlineSceneMarker";
import { cn } from "@/lib/utils";
import { STORY_EDITOR_PLACEHOLDER } from "@/constants/storyEditor";
import { detectSceneBoundaries, getLineOffset } from "@/lib/story/sceneDetection";
import type { useStoryEditor } from "@/hooks/useStoryEditor";
import type { EnhancedScriptBeat } from "@/types/script";
import type { Scene } from "@/types/episode";

// New enhanced components
import { StoryWorkflowIndicator, type WorkflowStage } from "./story/StoryWorkflowIndicator";
import { EnhancedScriptBeatBoard } from "./story/EnhancedScriptBeatBoard";
import { ScenePanelPreview } from "./story/ScenePanelPreview";
import { TextHighlightOverlay } from "./story/TextHighlightOverlay";
import { ScriptBeatBoard } from "./story/ScriptBeatBoard";
import { findTextRange } from "@/lib/story/textHighlighting";
import { mapBeatsToScenes, getMappingStats } from "@/lib/story/beatSceneMapping";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface StoryEditorProps {
    storyEditor: ReturnType<typeof useStoryEditor>;
    hasParsed: boolean;
    episodeId: string;
    episodeName?: string;
    seriesId?: string | null;
    seriesName?: string | null;
    episodeNumber?: number | null;
    characterCount: number;
    sceneCount: number;
    onSyncSeries?: () => void;
    isSyncingSeries?: boolean;
    scenes?: Scene[];
    showScenePreview?: boolean;
}

export type StoryViewMode = "text" | "board" | "split" | "enhanced";

export function StoryEditor({
    storyEditor,
    hasParsed,
    episodeId,
    episodeName,
    seriesId,
    seriesName,
    episodeNumber,
    characterCount,
    sceneCount,
    onSyncSeries,
    isSyncingSeries,
    scenes = [],
    showScenePreview = true,
}: StoryEditorProps) {
    // Track expanded scene markers
    const [expandedScenes, setExpandedScenes] = useState<Set<string>>(new Set());
    const [viewMode, setViewMode] = useState<StoryViewMode>("enhanced");

    // Enhanced editor state
    const [selectedBeatId, setSelectedBeatId] = useState<string | null>(null);
    const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
    const [workflowStage, setWorkflowStage] = useState<WorkflowStage>("plan");
    const [isLeftPanelCollapsed, setIsLeftPanelCollapsed] = useState(false);
    const [isRightPanelCollapsed, setIsRightPanelCollapsed] = useState(false);

    useEffect(() => {
        if (showScenePreview) {
            setIsRightPanelCollapsed(false);
        }
    }, [showScenePreview]);

    // Ref for textarea (used by TextHighlightOverlay)
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);

    // Detect scene boundaries in the text
    const sceneBoundaries = useMemo(() => {
        if (!hasParsed || !scenes.length || !storyEditor.storyText) {
            return [];
        }
        return detectSceneBoundaries(storyEditor.storyText, scenes);
    }, [hasParsed, scenes, storyEditor.storyText]);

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

    const scriptPreview = storyEditor.scriptPreview;
    const beats = scriptPreview?.beats || [];

    // Build enhanced beats with scene associations
    const enhancedBeats = useMemo<EnhancedScriptBeat[]>(() => {
        if (!beats.length) return [];

        // First pass: add sourceRange to all beats
        const beatsWithRanges = beats.map((beat) => {
            const enhanced: EnhancedScriptBeat = { ...beat };

            // Try to find source range from reference if available
            if (beat.reference && storyEditor.storyText) {
                const range = findTextRange(storyEditor.storyText, beat.reference);
                if (range) {
                    enhanced.sourceRange = range;
                    console.log('[Beat Highlight] Found sourceRange from reference:', beat.title, range);
                } else {
                    console.warn('[Beat Highlight] reference exists but findTextRange failed:', beat.reference);
                }
            } else if (beat.summary && storyEditor.storyText) {
                // Fallback: try to find using summary
                const range = findTextRange(storyEditor.storyText, beat.summary);
                if (range) {
                    enhanced.sourceRange = range;
                    console.log('[Beat Highlight] Found sourceRange from summary (fallback):', beat.title, range);
                } else {
                    console.warn('[Beat Highlight] No reference and summary not found in text:', beat.title);
                }
            } else {
                console.warn('[Beat Highlight] Beat has no reference or summary:', beat.title);
            }

            // Simple quality score (placeholder - would be calculated by AI)
            enhanced.qualityScore = {
                completeness: beat.summary ? 0.9 : 0.5,
                coherence: beat.dialogue ? 0.85 : 0.7,
                visualClarity: beat.cameraHint ? 0.9 : 0.6,
            };

            return enhanced;
        });

        // Second pass: smart Beat-Scene mapping
        const beatSceneMap = mapBeatsToScenes(beatsWithRanges, scenes, storyEditor.storyText);

        // Log mapping stats for debugging
        const stats = getMappingStats(beatSceneMap);
        console.log('[Beat-Scene Mapping] Stats:', stats);

        return beatsWithRanges.map(beat => ({
            ...beat,
            sceneIds: beatSceneMap.get(beat.id) || [],
        }));
    }, [beats, scenes, storyEditor.storyText]);

    // Get highlighted scenes based on selected beat
    const highlightedSceneIds = useMemo(() => {
        if (!selectedBeatId) return [];
        const beat = enhancedBeats.find(b => b.id === selectedBeatId);
        return beat?.sceneIds || [];
    }, [selectedBeatId, enhancedBeats]);

    // Determine workflow completion
    const completedStages = useMemo<WorkflowStage[]>(() => {
        const completed: WorkflowStage[] = [];
        if (storyEditor.storyText.length > 100) completed.push("create");
        if (hasParsed && beats.length > 0) completed.push("plan");
        if (hasParsed && scenes.length > 0) completed.push("breakdown");
        return completed;
    }, [storyEditor.storyText, hasParsed, beats.length, scenes.length]);

    // Router for navigation
    const router = useRouter();

    // Handle beat selection
    const handleBeatSelect = useCallback((beatId: string | null) => {
        setSelectedBeatId(beatId);
    }, []);

    // Handle scene navigation - jump to panels page
    const handleSceneClick = useCallback((sceneId: string) => {
        setSelectedSceneId(sceneId);
        // Navigate to panels page with scene highlight
        router.push(`/episodes/${episodeId}/panels?highlightScene=${sceneId}`);
    }, [router, episodeId]);

    // Keyboard shortcuts for beat navigation (after dependencies are defined)
    useKeyboardShortcuts({
        beats: enhancedBeats,
        selectedBeatId,
        onBeatSelect: handleBeatSelect,
        onSave: storyEditor.handleSave,
        isEditing: !storyEditor.isPreviewMode,
    });

    // Use enhanced view when we have beats
    const useEnhancedView = viewMode === "enhanced" && beats.length > 0;

    return (
        <div className={cn(
            "flex-1 flex flex-col h-full transition-all duration-300 ease-in-out relative z-0 min-w-0",
            "story-editor-container",
            storyEditor.isFullscreen && "fixed inset-0 z-50 bg-background"
        )}>
            {/* Workflow Indicator (only in enhanced mode) */}
            {useEnhancedView && (
                <StoryWorkflowIndicator
                    currentStage={workflowStage}
                    completedStages={completedStages}
                    onStageChange={setWorkflowStage}
                />
            )}

            <StoryEditorToolbar
                storyEditor={storyEditor}
                hasParsed={hasParsed}
                seriesId={seriesId}
                characterCount={characterCount}
                sceneCount={sceneCount}
                viewMode={viewMode}
                setViewMode={setViewMode}
            />

            <div className="flex-1 flex overflow-hidden">
                {useEnhancedView ? (
                    /* Enhanced Three-Column Layout */
                    <>
                        {/* Left: Beat Board */}
                        {!isLeftPanelCollapsed && (
                            <div className="w-[280px] flex flex-col border-r bg-muted/5">
                                <div className="h-8 px-3 flex items-center justify-between border-b bg-muted/10">
                                    <span className="text-xs font-medium text-muted-foreground">
                                        节拍 {beats.length > 0 && <span className="text-foreground/60">({beats.length})</span>}
                                    </span>
                                    <button
                                        onClick={() => setIsLeftPanelCollapsed(true)}
                                        className="p-0.5 hover:bg-muted/50 rounded"
                                    >
                                        <ChevronLeft className="w-3.5 h-3.5 text-muted-foreground" />
                                    </button>
                                </div>
                                <EnhancedScriptBeatBoard
                                    beats={enhancedBeats}
                                    scenes={scenes}
                                    selectedBeatId={selectedBeatId}
                                    onBeatSelect={handleBeatSelect}
                                    onSceneClick={handleSceneClick}
                                    className="flex-1"
                                />
                            </div>
                        )}

                        {/* Collapsed Left Panel Toggle */}
                        {isLeftPanelCollapsed && (
                            <div className="w-8 border-r bg-muted/5 flex items-center justify-center">
                                <button
                                    onClick={() => setIsLeftPanelCollapsed(false)}
                                    className="p-1 hover:bg-muted/50 rounded"
                                    title="展开节拍面板"
                                >
                                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                                </button>
                            </div>
                        )}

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
                                                        const scene = scenes.find(s => s.id === boundary.sceneId);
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

                                        {/* Text Highlight Overlay - Only in Enhanced View */}
                                        {useEnhancedView && (
                                            <TextHighlightOverlay
                                                textContent={storyEditor.storyText}
                                                selectedBeat={enhancedBeats.find(b => b.id === selectedBeatId) || null}
                                                textareaRef={textareaRef}
                                                onTextClick={setSelectedBeatId}
                                                beats={enhancedBeats}
                                            />
                                        )}


                                        <Textarea
                                            ref={(ref) => {
                                                // Auto-resize logic
                                                if (ref && !storyEditor.isFullscreen) {
                                                    ref.style.height = 'auto';
                                                    ref.style.height = `${Math.max(window.innerHeight - 300, ref.scrollHeight)}px`;
                                                }
                                            }}
                                            value={storyEditor.storyText}
                                            onChange={(e) => {
                                                storyEditor.setStoryText(e.target.value);
                                                // Trigger resize
                                                e.target.style.height = 'auto';
                                                e.target.style.height = `${Math.max(window.innerHeight - 300, e.target.scrollHeight)}px`;
                                            }}
                                            placeholder={STORY_EDITOR_PLACEHOLDER}
                                            className={cn(
                                                "w-full resize-none border-0 focus-visible:ring-0 p-0",
                                                "bg-transparent placeholder:text-muted-foreground/40",
                                                "story-editor-text relative z-0",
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

                        {/* Right: Scene & Panel Preview */}
                        {showScenePreview && (
                            <>
                                {!isRightPanelCollapsed ? (
                                    <div className="w-[300px] flex flex-col border-l bg-muted/5">
                                        <div className="h-8 px-3 flex items-center justify-between border-b bg-muted/10">
                                            <span className="text-xs font-medium text-muted-foreground">
                                                场景与分镜 {scenes.length > 0 && <span className="text-foreground/60">({scenes.length})</span>}
                                            </span>
                                            <button
                                                onClick={() => setIsRightPanelCollapsed(true)}
                                                className="p-0.5 hover:bg-muted/50 rounded"
                                            >
                                                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                                            </button>
                                        </div>
                                        <ScenePanelPreview
                                            scenes={scenes}
                                            selectedSceneId={selectedSceneId}
                                            highlightedSceneIds={highlightedSceneIds}
                                            onSceneSelect={handleSceneClick}
                                            className="flex-1"
                                        />
                                    </div>
                                ) : (
                                    <div className="w-8 border-l bg-muted/5 flex items-center justify-center">
                                        <button
                                            onClick={() => setIsRightPanelCollapsed(false)}
                                            className="p-1 hover:bg-muted/50 rounded"
                                            title="展开场景面板"
                                        >
                                            <ChevronLeft className="w-4 h-4 text-muted-foreground" />
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </>
                ) : (
                    /* Original Two-Column Layout */
                    <>
                        {/* Left Panel: Script Beats (Board or Split Left) */}
                        {(viewMode === "board" || viewMode === "split") && (
                            <div className={cn(
                                "flex flex-col border-r bg-muted/5",
                                viewMode === "split" ? "w-2/5 min-w-[300px] max-w-[500px]" : "w-full"
                            )}>
                                <div className="h-8 px-3 flex items-center justify-between border-b bg-muted/10">
                                    <span className="text-xs font-medium text-muted-foreground">
                                        节拍 {beats.length > 0 && <span className="text-foreground/60">({beats.length})</span>}
                                    </span>
                                </div>
                                <ScriptBeatBoard
                                    beats={beats}
                                    className="flex-1"
                                />
                            </div>
                        )}

                        {/* Right Panel: Text Editor (Text or Split Right) */}
                        {(viewMode === "text" || viewMode === "split") && (
                            <div className={cn(
                                "flex-1 relative overflow-y-auto custom-scrollbar",
                                storyEditor.isFullscreen ? "h-full" : "h-full"
                            )}>
                                <div className={cn(
                                    "max-w-[70ch] mx-auto px-12 py-8 relative",
                                    storyEditor.isPreviewMode && "animate-in fade-in duration-200",
                                    storyEditor.isFullscreen ? "min-h-full" : "min-h-full"
                                )}>
                                    {!storyEditor.isPreviewMode ? (
                                        <>
                                            {/* Scene Markers Overlay - Before text editing mode */}
                                            {hasParsed && sceneBoundaries.length > 0 && (
                                                <div className="absolute inset-0 pointer-events-none z-10">
                                                    <div className="relative">
                                                        {sceneBoundaries.map((boundary) => {
                                                            const scene = scenes.find(s => s.id === boundary.sceneId);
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
                                                    // Auto-resize logic
                                                    if (ref && !storyEditor.isFullscreen) {
                                                        ref.style.height = 'auto';
                                                        ref.style.height = `${Math.max(window.innerHeight - 300, ref.scrollHeight)}px`;
                                                    }
                                                }}
                                                value={storyEditor.storyText}
                                                onChange={(e) => {
                                                    storyEditor.setStoryText(e.target.value);
                                                    // Trigger resize
                                                    e.target.style.height = 'auto';
                                                    e.target.style.height = `${Math.max(window.innerHeight - 300, e.target.scrollHeight)}px`;
                                                }}
                                                placeholder={STORY_EDITOR_PLACEHOLDER}
                                                className={cn(
                                                    "w-full resize-none border-0 focus-visible:ring-0 p-0",
                                                    "bg-transparent placeholder:text-muted-foreground/40",
                                                    "story-editor-text relative z-0",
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
