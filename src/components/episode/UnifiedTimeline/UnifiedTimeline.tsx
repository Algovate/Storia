"use client";

import { useRef, useEffect, Fragment, useMemo, useState, useCallback } from "react";
import { Play, Pause, Plus } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { Panel } from "@/types/episode";
import type { AudioDirectorPlan, AudioDirectorSegment } from "@/types/audioDirectorPlan";
import { usePanelDragAndDrop } from "@/hooks/panels/usePanelDragAndDrop";

// Local imports
import { TimelineItem } from "./components/TimelineItem";
import { TimelineConnector } from "./components/TimelineConnector";
import { TimelineSegment } from "./components/TimelineSegment";
import { AudioSegmentEditor } from "./components/AudioSegmentEditor";
import { SpeechSegment } from "./components/SpeechSegment";
import { useSegmentDragAndDrop } from "./hooks/useSegmentDragAndDrop";
import { useTimelineZoom } from "./hooks/useTimelineZoom";
import { useTimelinePlayback } from "./hooks/useTimelinePlayback";
import { usePanelTimelines } from "./hooks/usePanelTimelines";
import { useAudioSegments } from "./hooks/useAudioSegments";
import { useSpeechSegments } from "./hooks/useSpeechSegments";
import { useEpisodePlayback } from "./hooks/useEpisodePlayback";
import { LANE_HEIGHT, CONNECTOR_Y, MIN_PANEL_WIDTH, MIN_SEGMENT_WIDTH } from "./constants";

// ============================================================================
// Props
// ============================================================================

interface UnifiedTimelineProps {
    panels: Panel[];
    selectedIndex: number;
    onSelect: (index: number) => void;
    onReorder?: (panels: Panel[]) => void;
    isGenerating?: boolean;
    videoModel?: string;
    isBatchMode?: boolean;
    selectedPanelIds?: Set<string>;
    onToggleSelect?: (id: string) => void;
    audioDirectorPlan?: AudioDirectorPlan | string | null;
    onUpdateAudioDirectorPlan?: (plan: AudioDirectorPlan) => void;
    regeneratingPanelId?: string | null;
    className?: string;
}

export function UnifiedTimeline({
    panels,
    selectedIndex,
    onSelect,
    onReorder,
    isGenerating = false,
    videoModel,
    isBatchMode = false,
    selectedPanelIds = new Set(),
    onToggleSelect,
    audioDirectorPlan,
    onUpdateAudioDirectorPlan,
    regeneratingPanelId,
    className,
}: UnifiedTimelineProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const selectedItemRef = useRef<HTMLDivElement>(null);

    // 1. Logic Helpers & Hooks
    const { getDragProps } = usePanelDragAndDrop({
        panels,
        onReorder,
        isDisabled: isGenerating,
    });

    const panelTimelines = usePanelTimelines(panels);
    const segmentMeta = useAudioSegments(audioDirectorPlan, panels, panelTimelines);
    const speechSegments = useSpeechSegments(audioDirectorPlan, panels, panelTimelines);

    // 2. Zoom & Layout Metrics
    const totalDuration = useMemo(() =>
        panelTimelines.length > 0 ? panelTimelines[panelTimelines.length - 1].end : 0
        , [panelTimelines]);

    const { pxPerSecond, timeToPixels } = useTimelineZoom(totalDuration);

    const { playingSegmentId, handlePlayPreview } = useTimelinePlayback(panels);

    // BGM Drag & Drop Logic
    const parsedPlan = useMemo(() => {
        if (!audioDirectorPlan) return null;
        if (typeof audioDirectorPlan === "string") {
            try { return JSON.parse(audioDirectorPlan) as AudioDirectorPlan; } catch { return null; }
        }
        return audioDirectorPlan;
    }, [audioDirectorPlan]);

    const handleUpdateSegment = useCallback((segmentId: string, updates: { startPanelId: string; endPanelId: string }) => {
        if (!parsedPlan || !onUpdateAudioDirectorPlan) return;

        const newSegments = parsedPlan.segments?.map(s =>
            s.segmentId === segmentId ? { ...s, ...updates } : s
        ) || [];

        onUpdateAudioDirectorPlan({
            ...parsedPlan,
            segments: newSegments
        });
    }, [parsedPlan, onUpdateAudioDirectorPlan]);

    const {
        handleSegmentDragStart,
        handleSegmentDragOver,
        handleSegmentDrop,
        isDraggingSegment
    } = useSegmentDragAndDrop({
        panels,
        onUpdateSegment: handleUpdateSegment
    });

    const handleContainerDrop = useCallback((e: React.DragEvent) => {
        if (!isDraggingSegment || !containerRef.current) return;

        e.preventDefault();

        // Calculate drop target panel based on X position
        // This is a simplified hit test based on panelTimelines
        // We know logical start/end times of panels

        // We need X relative to the SCROLL CONTENT, not the viewport
        // containerRef is the scrollable container.
        // e.clientX is viewport.
        const containerRect = containerRef.current.getBoundingClientRect();
        const scrollLeft = containerRef.current.scrollLeft;
        const clickX = e.clientX - containerRect.left + scrollLeft;

        // Convert to time (roughly)?
        // Actually, we can just iterate panelTimelines and check X ranges
        // But TimelineItem renders absolute left/width. 
        // We can replicate that logic or use time.

        // Let's use useTimelineZoom's timeToPixels output indirectly?
        // We don't have pixelsToTime exposed.
        // But we have pxPerSecond.
        // time = x / pxPerSecond.
        // This assumes no margins? 
        // TimelineRender: `style={{ left: startPx, width: widthPx }}`. Yes.

        // We need pxPerSecond here, which is available in render scope, but not here cleanly unless we move this.
        // Actually pxPerSecond is from a hook called below. 
        // Let's look further down.
        // I'll move this handler inside the render or access pxPerSecond via ref if needed.
        // Wait, pxPerSecond is returned by useTimelineZoom(totalDuration) at line 124.
        // I should move this handler BELOW that.
    }, []);

    // Playback Engine
    const handleAddSegment = useCallback(() => {
        if (!parsedPlan || !onUpdateAudioDirectorPlan || panels.length === 0) return;

        const startPanelId = panels[selectedIndex]?.id || panels[0].id;

        const newSegment: AudioDirectorSegment = {
            segmentId: crypto.randomUUID(),
            startPanelId,
            endPanelId: startPanelId,
            mood: "neutral",
            energy: 0.5,
            bpmRange: [80, 120]
        };

        onUpdateAudioDirectorPlan({
            ...parsedPlan,
            segments: [...(parsedPlan.segments || []), newSegment]
        });
    }, [parsedPlan, onUpdateAudioDirectorPlan, panels, selectedIndex]);

    // Playback Engine
    const {
        isPlaying: isGlobalPlaying,
        currentTime: globalTime,
        togglePlay: toggleGlobalPlay,
        seek: seekGlobal
    } = useEpisodePlayback({
        panels,
        panelTimelines,
        speechSegments,
        bgmSegments: segmentMeta,
        onPanelSelect: onSelect
    });

    // Sync active panel 
    useEffect(() => {
        if (!isGlobalPlaying) return;
        const currentPanelIndex = panelTimelines.findIndex(p => globalTime >= p.start && globalTime < p.end);
        if (currentPanelIndex !== -1 && currentPanelIndex !== selectedIndex) {
            onSelect(currentPanelIndex);
        }
    }, [globalTime, isGlobalPlaying, panelTimelines, selectedIndex, onSelect]);

    // Simple speech playback (for manual click)
    const [playingSpeechUrl, setPlayingSpeechUrl] = useState<string | null>(null);
    const speechAudioRef = useRef<HTMLAudioElement | null>(null);
    const [editingSegmentId, setEditingSegmentId] = useState<string | null>(null);

    useEffect(() => {
        return () => {
            if (speechAudioRef.current) {
                speechAudioRef.current.pause();
            }
        };
    }, []);

    const handlePlaySpeech = (url: string) => {
        if (playingSpeechUrl === url) {
            speechAudioRef.current?.pause();
            setPlayingSpeechUrl(null);
        } else {
            if (speechAudioRef.current) speechAudioRef.current.pause();
            const audio = new Audio(url);
            audio.onended = () => setPlayingSpeechUrl(null);
            audio.play().catch(console.error);
            speechAudioRef.current = audio;
            setPlayingSpeechUrl(url);
        }
    };

    const baseWidth = useMemo(() =>
        Math.max(totalDuration * pxPerSecond, panels.length * MIN_PANEL_WIDTH)
        , [totalDuration, pxPerSecond, panels.length]);

    // Playhead position
    const playheadLeft = timeToPixels(globalTime);




    // 3. Auto-scroll to selected item
    useEffect(() => {
        if (selectedItemRef.current && containerRef.current) {
            const container = containerRef.current;
            const item = selectedItemRef.current;
            const containerRect = container.getBoundingClientRect();
            const itemRect = item.getBoundingClientRect();

            if (itemRect.left < containerRect.left || itemRect.right > containerRect.right) {
                item.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
            }
        }
    }, [selectedIndex]);

    // Render
    return (
        <div className="flex flex-col min-h-[140px] relative">
            {/* Timeline Header with Controls */}
            <div className="flex items-center justify-between border-b border-border/50 bg-slate-200/60 px-4 py-2 text-xs text-muted-foreground shrink-0">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        时间轴
                    </div>

                    <button
                        onClick={handleAddSegment}
                        className="p-1 rounded-full hover:bg-background/80 transition-colors text-muted-foreground hover:text-foreground"
                        title="添加 BGM 片段"
                    >
                        <Plus className="h-4 w-4" />
                    </button>

                    {/* Playback Controls */}
                    <div className="flex items-center gap-1 bg-background/50 rounded-full px-1 py-0.5 border border-border/20">
                        <button
                            onClick={() => toggleGlobalPlay()}
                            className={cn(
                                "flex items-center gap-1.5 px-2 py-0.5 rounded-full transition-colors text-xs font-medium",
                                isGlobalPlaying ? "bg-primary text-primary-foreground" : "hover:bg-primary/10 text-foreground"
                            )}
                        >
                            {isGlobalPlaying ? (
                                <>
                                    <span className="w-2 h-2 rounded-[1px] bg-current" />
                                    <span>暂停</span>
                                </>
                            ) : (
                                <>
                                    <span className="w-0 h-0 border-t-[4px] border-t-transparent border-l-[6px] border-l-current border-b-[4px] border-b-transparent ml-0.5" />
                                    <span>播放全集</span>
                                </>
                            )}
                        </button>
                        <span className="px-1 text-[10px] font-mono tabular-nums">
                            {Math.floor(globalTime / 60)}:{Math.floor(globalTime % 60).toString().padStart(2, '0')}
                        </span>
                    </div>
                </div>
                <span>拖动分镜可调整顺序</span>
            </div>

            <div
                ref={containerRef}
                className={cn(
                    "overflow-x-auto scrollbar-thin scrollbar-thumb-muted-foreground/10 hover:scrollbar-thumb-muted-foreground/30 scrollbar-track-transparent flex-1 relative select-none",
                    className
                )}
                // Click on timeline to seek?
                onClick={(e) => {
                    // Simple seek hack: click x / pxPerSecond
                    // This requires getting x relative to content. 
                    // Leaving for future enhancement to avoid messing up dragging.
                }}
                onDragOver={handleSegmentDragOver}
                onDrop={handleContainerDrop}
            >
                <div className="flex min-w-full w-max flex-col justify-center gap-1.5 p-1.5 pt-3 relative">

                    {/* Playhead */}
                    <div
                        className="absolute top-0 bottom-0 w-px bg-red-500 z-50 pointer-events-none shadow-[0_0_4px_rgba(239,68,68,0.5)] transition-transform duration-75 will-change-transform"
                        style={{ transform: `translateX(${playheadLeft}px)` }}
                    >
                        <div className="absolute -top-1 -translate-x-1/2 text-[9px] text-white bg-red-500 px-1 rounded-sm font-mono">
                            {globalTime.toFixed(1)}s
                        </div>
                    </div>

                    {/* Lane: Speech Segments */}
                    {speechSegments.length > 0 && (
                        <div className="relative h-7 px-1 overflow-visible z-10 mb-1" style={{ minWidth: baseWidth }}>
                            {speechSegments.map(segment => {
                                const startPx = timeToPixels(segment.startTime);
                                const widthPx = timeToPixels(segment.duration);

                                return (
                                    <SpeechSegment
                                        key={segment.id}
                                        segment={segment}
                                        isPlaying={playingSpeechUrl === segment.audioUrl}
                                        startPx={startPx}
                                        widthPx={widthPx}
                                        onSelect={onSelect}
                                        onPlayPreview={handlePlaySpeech}
                                    />
                                );
                            })}
                        </div>
                    )}

                    {/* Lane: Audio/Mood Segments */}
                    {segmentMeta.length > 0 && (
                        <div className="relative h-7 px-1 overflow-visible z-10" style={{ minWidth: baseWidth }}>
                            {segmentMeta.map(segment => {
                                const startPx = timeToPixels(segment.startTime);
                                const endPx = timeToPixels(segment.endTime);
                                const widthPx = Math.max(MIN_SEGMENT_WIDTH, endPx - startPx);

                                return (
                                    <TimelineSegment
                                        key={segment.segmentId}
                                        segment={segment}
                                        isPlaying={playingSegmentId === segment.segmentId}
                                        startPx={startPx}
                                        widthPx={widthPx}
                                        onSelect={onSelect}
                                        onPlayPreview={handlePlayPreview}
                                        draggable={true}
                                        onDragStart={(e) => handleSegmentDragStart(segment, e)}
                                        onEdit={(id) => setEditingSegmentId(id)}
                                    />
                                );
                            })}
                        </div>
                    )}

                    {/* Bottom Lane: Panels */}
                    <div className="relative" style={{ minWidth: baseWidth, minHeight: LANE_HEIGHT }}>
                        {panels.map((panel, index) => {
                            const isSelected = index === selectedIndex;
                            const isRegenerating = regeneratingPanelId === panel.id;
                            const timeline = panelTimelines[index];
                            if (!timeline) return null;

                            const startPx = timeToPixels(timeline.start);
                            const widthPx = Math.max(MIN_PANEL_WIDTH, timeToPixels(timeline.duration));
                            const nextPanel = panels[index + 1];
                            const nextTimeline = panelTimelines[index + 1];

                            return (
                                <Fragment key={panel.id}>
                                    <div
                                        className="absolute"
                                        style={{ left: startPx, width: widthPx }}
                                    >
                                        <TimelineItem
                                            dragRef={isSelected ? selectedItemRef : undefined}
                                            panel={panel}
                                            index={index}
                                            isSelected={isSelected}
                                            isGenerating={isGenerating}
                                            isRegenerating={isRegenerating}
                                            isBatchMode={isBatchMode}
                                            isBatchSelected={selectedPanelIds.has(panel.id)}
                                            onSelect={() => onSelect(index)}
                                            onToggleSelect={(e) => {
                                                e?.stopPropagation();
                                                if (onToggleSelect) onToggleSelect(panel.id);
                                            }}
                                            onDoubleClick={isBatchMode ? () => onSelect(index) : undefined}
                                            {...getDragProps(index)}
                                            width={widthPx}
                                            videoModel={videoModel}
                                        />
                                    </div>
                                    {nextPanel && nextTimeline && (
                                        <div
                                            className="absolute"
                                            style={{
                                                left: timeToPixels(timeline.end),
                                                top: CONNECTOR_Y,
                                                transform: "translate(-50%, -50%)",
                                            }}
                                        >
                                            <TimelineConnector panel={panel} nextPanel={nextPanel} />
                                        </div>
                                    )}
                                </Fragment>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Global BGM Editor Overlay */}
            {editingSegmentId && parsedPlan?.segments && (
                <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none">
                    <div className="pointer-events-auto">
                        <AudioSegmentEditor
                            segment={parsedPlan.segments.find(s => s.segmentId === editingSegmentId)!}
                            onUpdate={(id, updates) => handleUpdateSegment(id, updates as any)}
                            onDelete={(id) => {
                                if (!parsedPlan || !onUpdateAudioDirectorPlan) return;
                                const newSegments = parsedPlan.segments?.filter(s => s.segmentId !== id) || [];
                                onUpdateAudioDirectorPlan({ ...parsedPlan, segments: newSegments });
                            }}
                            onClose={() => setEditingSegmentId(null)}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
