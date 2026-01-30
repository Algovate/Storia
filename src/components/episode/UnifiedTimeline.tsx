"use client";

import { useRef, useEffect, Fragment, useState, useMemo } from "react";
import { cn } from "@/lib/infra/utils";
import type { Panel } from "@/types/episode";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import { usePanelDragAndDrop } from "@/hooks/panels/usePanelDragAndDrop";
import { TimelineItem } from "./unified-timeline/TimelineItem";
import { TimelineConnector } from "./unified-timeline/TimelineConnector";
import { calculatePanelTimeline } from "@/lib/config/timeline";
import { BGM_LIBRARY } from "@/lib/audio/bgm/library";
import { AudioGuard } from "@/components/common/AudioGuard";
import { Play, Square, Volume2 } from "lucide-react";

// ============================================================================
// Constants
// ============================================================================

const TARGET_WIDTH = 1200;
const MIN_PX_PER_SECOND = 20;
const MAX_PX_PER_SECOND = 150;
const DEFAULT_PX_PER_SECOND = 40;
const MIN_PANEL_WIDTH = 140;
const MIN_SEGMENT_WIDTH = 60;
const LANE_HEIGHT = 160;
const CONNECTOR_Y = 100; // Vertical position of the connector line

const MOOD_LABELS: Record<string, { label: string; tooltip: string }> = {
    tense: { label: "紧张", tooltip: "High tension, suspenseful" },
    epic: { label: "史诗", tooltip: "Grand, heroic, orchestral" },
    calm: { label: "平静", tooltip: "Peaceful, serene, ambient" },
    sad: { label: "悲伤", tooltip: "Melancholic, emotional" },
    mysterious: { label: "神秘", tooltip: "Eerie, unknown, dark" },
    happy: { label: "欢快", tooltip: "Upbeat, energetic, positive" },
    action: { label: "动作", tooltip: "Fast-paced, high energy" },
    suspense: { label: "悬疑", tooltip: "Uncertainty, anticipation" },
};

function clamp(val: number, min: number, max: number) {
    return Math.min(Math.max(val, min), max);
}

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
    regeneratingPanelId,
    className,
}: UnifiedTimelineProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const selectedItemRef = useRef<HTMLDivElement>(null);

    const { getDragProps } = usePanelDragAndDrop({
        panels,
        onReorder,
        isDisabled: isGenerating,
    });

    // Audio preview state
    const [playingSegmentId, setPlayingSegmentId] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Stop audio on unmount
    useEffect(() => {
        return () => {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
            }
        };
    }, []);

    const handlePlayPreview = (segment: any, e: React.MouseEvent) => {
        e.stopPropagation();

        // If playing this segment, stop it
        if (playingSegmentId === segment.segmentId) {
            handleStopPreview(e);
            return;
        }

        // Stop current
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current = null;
        }

        // Resolve BGM track
        // 1. Check start panel for explicit BGM
        const startPanel = panels[segment.startIndex];
        let trackUrl = "";

        if (startPanel?.soundDesignSpec) {
            try {
                const spec = typeof startPanel.soundDesignSpec === 'string'
                    ? JSON.parse(startPanel.soundDesignSpec)
                    : startPanel.soundDesignSpec;

                if (spec.bgm?.trackId && spec.bgm.action === 'start') {
                    const track = BGM_LIBRARY.find(t => t.id === spec.bgm.trackId);
                    if (track?.filename) {
                        trackUrl = `/music/${track.filename}`;
                    }
                }
            } catch (e) { console.error("Failed to parse sound spec", e); }
        }

        // 2. Fallback to mood-based track if no explicit BGM or track not found
        if (!trackUrl) {
            // Map segment mood (soundDesign) to library mood (musicLibrary)
            const moodMapping: Record<string, string> = {
                'tense': 'action',
                'epic': 'action',
                'mysterious': 'suspense',
                'happpy': 'happy', // typos handling just in case
                // calm and sad match directly
            };

            const targetMood = moodMapping[segment.mood] || segment.mood;
            const moodTrack = BGM_LIBRARY.find(t => t.mood === targetMood);

            if (moodTrack?.filename) {
                trackUrl = `/music/${moodTrack.filename}`;
            } else {
                console.log(`[UnifiedTimeline] No track found for mood: ${segment.mood} (mapped to: ${targetMood})`);
            }
        }

        if (trackUrl) {
            const audio = new Audio(trackUrl);
            audio.volume = 0.5; // Preview volume
            audio.loop = true;
            audio.play().catch(e => console.error("Playback failed", e));
            audioRef.current = audio;
            setPlayingSegmentId(segment.segmentId);
        } else {
            console.warn("No BGM track found for preview");
        }
    };

    const handleStopPreview = (e?: React.MouseEvent) => {
        e?.stopPropagation();
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current = null;
        }
        setPlayingSegmentId(null);
    };

    // Auto-scroll to selected item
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

    const panelTimelines = useMemo(() => {
        let previousEnd = 0;
        return panels.map((panel, index) => {
            const targetDuration = panel.targetVideoDuration ?? null;
            const actualDuration = panel.videoDuration ?? null;
            const timelineDuration = actualDuration ?? targetDuration ?? null;
            const computed = calculatePanelTimeline(
                index,
                previousEnd,
                panel.rhythmTag,
                timelineDuration
            );
            const start = panel.timelineStart ?? computed.timelineStart;
            const duration = computed.duration;
            const end = start + duration;
            previousEnd = Math.max(previousEnd, end);

            return {
                panelId: panel.id,
                start,
                duration,
                end,
            };
        });
    }, [panels]);

    const totalDuration = panelTimelines.length > 0 ? panelTimelines[panelTimelines.length - 1].end : 0;
    const pixelsPerSecond = totalDuration > 0
        ? clamp(TARGET_WIDTH / totalDuration, MIN_PX_PER_SECOND, MAX_PX_PER_SECOND)
        : DEFAULT_PX_PER_SECOND;
    const baseWidth = Math.max(totalDuration * pixelsPerSecond, panels.length * MIN_PANEL_WIDTH);
    const timeToPixels = (time: number) => time * pixelsPerSecond;

    const parsedAudioPlan = (() => {
        if (!audioDirectorPlan) return null;
        if (typeof audioDirectorPlan === "string") {
            try {
                return JSON.parse(audioDirectorPlan) as AudioDirectorPlan;
            } catch {
                return null;
            }
        }
        return audioDirectorPlan;
    })();

    const segmentMeta = (() => {
        if (!parsedAudioPlan?.segments?.length) return [];
        const indexById = new Map(panels.map((panel, index) => [panel.id, index]));
        return parsedAudioPlan.segments
            .map(segment => {
                const startIndex = indexById.get(segment.startPanelId);
                const endIndex = indexById.get(segment.endPanelId);
                if (startIndex === undefined || endIndex === undefined) return null;
                const start = Math.min(startIndex, endIndex);
                const end = Math.max(startIndex, endIndex);
                const startTimeline = panelTimelines[start];
                const endTimeline = panelTimelines[end];
                if (!startTimeline || !endTimeline) return null;
                return {
                    ...segment,
                    startIndex: start,
                    endIndex: end,
                    length: end - start + 1,
                    startTime: startTimeline.start,
                    endTime: endTimeline.end,
                };
            })
            .filter(Boolean) as Array<AudioDirectorPlan["segments"][number] & {
                startIndex: number;
                endIndex: number;
                length: number;
                startTime: number;
                endTime: number;
            }>;
    })();

    const moodColors: Record<string, string> = {
        tense: "bg-rose-200/80 text-rose-700 hover:bg-rose-300",
        epic: "bg-amber-200/80 text-amber-700 hover:bg-amber-300",
        calm: "bg-blue-200/80 text-blue-700 hover:bg-blue-300",
        sad: "bg-slate-200/80 text-slate-700 hover:bg-slate-300",
        mysterious: "bg-zinc-200/80 text-zinc-700 hover:bg-zinc-300",
    };

    return (
        <div
            ref={containerRef}
            className={cn(
                "overflow-x-auto scrollbar-thin scrollbar-thumb-muted-foreground/10 hover:scrollbar-thumb-muted-foreground/30 scrollbar-track-transparent min-h-[80px]",
                className
            )}
        >
            <div className="flex min-w-full w-max flex-col justify-center gap-1.5 p-1.5">
                {segmentMeta.length > 0 && (
                    <div className="relative h-7 px-1 overflow-visible z-10" style={{ minWidth: baseWidth }}>
                        {segmentMeta.map(segment => {
                            const startPx = timeToPixels(segment.startTime);
                            const endPx = timeToPixels(segment.endTime);
                            const widthPx = Math.max(MIN_SEGMENT_WIDTH, endPx - startPx);
                            const isPlaying = playingSegmentId === segment.segmentId;

                            return (
                                <div
                                    key={segment.segmentId}
                                    className={cn(
                                        "absolute top-0 bottom-0 rounded-md px-2 py-0.5 text-[10px] font-medium whitespace-nowrap cursor-pointer transition-all group flex items-center gap-1.5",
                                        moodColors[segment.mood] || "bg-muted/60 text-muted-foreground",
                                        isPlaying && "ring-2 ring-primary ring-offset-1 z-20 shadow-md"
                                    )}
                                    style={{ left: startPx, width: widthPx }}
                                    onClick={() => onSelect(segment.startIndex)}
                                    aria-label={`跳转到分段起点 #${segment.startIndex + 1}`}
                                >
                                    {/* Playback Control (Only visible when audio is enabled) */}
                                    <AudioGuard>
                                        <button
                                            onClick={(e) => handlePlayPreview(segment, e)}
                                            className={cn(
                                                "w-4 h-4 rounded-full bg-black/10 hover:bg-black/20 flex items-center justify-center transition-opacity",
                                                isPlaying ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                                            )}
                                            title={isPlaying ? "停止试听" : "试听配乐"}
                                        >
                                            {isPlaying ? (
                                                <Square className="w-2 h-2 fill-current" />
                                            ) : (
                                                <Play className="w-2 h-2 fill-current ml-0.5" />
                                            )}
                                        </button>
                                    </AudioGuard>

                                    <span className="truncate">
                                        {MOOD_LABELS[segment.mood]?.label ?? segment.mood}
                                    </span>

                                    {isPlaying && (
                                        <Volume2 className="w-3 h-3 animate-pulse opacity-50 ml-auto" />
                                    )}

                                    <div className="pointer-events-none absolute left-0 top-full mt-1 hidden w-max max-w-[200px] rounded-md border bg-background px-2 py-1 text-[10px] text-foreground shadow-lg group-hover:block z-30">
                                        <div className="font-medium">{MOOD_LABELS[segment.mood]?.tooltip ?? segment.mood}</div>
                                        <div className="text-muted-foreground">#${segment.startIndex + 1} - #{segment.endIndex + 1}</div>
                                        <div className="text-muted-foreground">{segment.bpmRange?.[0]}-{segment.bpmRange?.[1]} BPM · 能量 {segment.energy}</div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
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
    );
}
