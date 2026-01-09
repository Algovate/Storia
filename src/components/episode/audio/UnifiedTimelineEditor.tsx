import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { SoundDesignSpec, SpeechTrack, PanelData } from "@/types/episode";
import { PanelKeyframe } from "@/types/keyframes";
import { Button } from "@/components/ui/Button";
import { Play, Pause, Plus, Wand2, RefreshCw, Image as ImageIcon, Music, Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui";

interface UnifiedTimelineEditorProps {
    panel: PanelData;
    spec: SoundDesignSpec | null;
    keyframes?: PanelKeyframe[];
    targetDuration?: number;
    isPlaying?: boolean; // External playback control
    onPlayChange?: (playing: boolean) => void; // Playback state callback
    onUpdate: (newSpec: SoundDesignSpec) => void;
    onKeyframesChange?: (frames: PanelKeyframe[]) => void;
    onAIPlan?: () => void;
    isAIPlanLoading?: boolean;
    onPreviewImageChange?: (url: string | null) => void;
    readOnly?: boolean;
}

const PIXELS_PER_SECOND = 40;
const SFX_INTENSITY_COLORS: Record<string, string> = {
    high: "bg-red-400",
    medium: "bg-yellow-400",
    low: "bg-green-400",
};

const getSfxIntensityLabel = (intensity?: string) => {
    switch (intensity) {
        case "high":
            return "高";
        case "medium":
            return "中";
        case "low":
            return "低";
        default:
            return "未设";
    }
};

export function UnifiedTimelineEditor({
    panel,
    spec,
    keyframes = [],
    targetDuration,
    isPlaying: externalIsPlaying,
    onPlayChange,
    onUpdate,
    onKeyframesChange,
    onAIPlan,
    isAIPlanLoading,
    onPreviewImageChange,
    readOnly
}: UnifiedTimelineEditorProps) {
    const [duration, setDuration] = useState(panel.videoDuration || 5.0);
    const [internalIsPlaying, setInternalIsPlaying] = useState(false);

    // Use external playback state if provided, otherwise use internal
    const isPlaying = externalIsPlaying !== undefined ? externalIsPlaying : internalIsPlaying;
    const setIsPlaying = useCallback((playing: boolean) => {
        if (onPlayChange) {
            onPlayChange(playing);
        } else {
            setInternalIsPlaying(playing);
        }
    }, [onPlayChange]);

    const [isGenerating, setIsGenerating] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const scrollRef = useRef<HTMLDivElement>(null);
    const audioRefs = useRef<Record<string, HTMLAudioElement>>({});

    // Memoize tracks to prevent effect restarts on every render
    const tracks = useMemo(() => spec?.speechTracks || [], [spec?.speechTracks]);
    const sfxTriggers = useMemo(() => spec?.soundEffects || [], [spec?.soundEffects]);

    // Calculate dynamic duration based on tracks & Initialize Audio
    useEffect(() => {
        let maxEndTime = panel.videoDuration || 5;

        // Use larger of targetDuration or panel duration as base preference
        if (targetDuration) {
            maxEndTime = Math.max(maxEndTime, targetDuration);
        }

        if (tracks.length > 0) {
            const tracksEnd = Math.max(...tracks.map(t => t.startTime + (t.duration || 1)));
            maxEndTime = Math.max(maxEndTime, tracksEnd);
        }

        if (sfxTriggers.length > 0) {
            const sfxEnd = Math.max(...sfxTriggers.map(t => t.triggerTime + 2)); // Assume 2s visual duration for SFX point
            maxEndTime = Math.max(maxEndTime, sfxEnd);
        }

        // Also check keyframes (though they usually fit within video duration)
        if (keyframes.length > 0) {
            const keyframesEnd = Math.max(...keyframes.map(k => k.timeSec || 0));
            maxEndTime = Math.max(maxEndTime, keyframesEnd);
        }

        setDuration(Math.max((maxEndTime || 0) + 1, 5));

        // Initialize Audio objects
        tracks.forEach(track => {
            if (track.audioUrl) {
                if (!audioRefs.current[track.id]) {
                    const audio = new Audio(track.audioUrl);
                    audio.preload = 'auto'; // Load immediately for quick playback
                    audioRefs.current[track.id] = audio;
                } else if (audioRefs.current[track.id].src !== track.audioUrl) {
                    audioRefs.current[track.id].src = track.audioUrl;
                }
            }
        });

        // Cleanup removed tracks
        Object.keys(audioRefs.current).forEach(id => {
            if (!tracks.find(t => t.id === id)) {
                audioRefs.current[id].pause();
                delete audioRefs.current[id];
            }
        });

    }, [tracks, sfxTriggers, keyframes, panel.videoDuration, targetDuration]); // Added targetDuration dependency

    // Handle Unmount cleanup
    useEffect(() => {
        return () => {
            Object.values(audioRefs.current).forEach(audio => audio.pause());
            audioRefs.current = {};
        };
    }, []);

    // Playback Loop & Sync
    useEffect(() => {
        let interval: NodeJS.Timeout;

        // Sync Audio States - use ref to get latest tracks without triggering effect
        const syncAudio = (time: number, playing: boolean) => {
            Object.entries(audioRefs.current).forEach(([id, audio]) => {
                const track = tracks.find(t => t.id === id);
                if (!track) return;

                const trackStart = track.startTime;
                const trackEnd = trackStart + (track.duration || 0);

                if (playing && time >= trackStart && time < trackEnd) {
                    // Should be playing
                    const targetTime = time - trackStart;
                    if (audio.paused) {
                        audio.currentTime = targetTime;
                        audio.play().catch(e => console.warn(`Track ${id} play failed`, e));
                    } else if (Math.abs(audio.currentTime - targetTime) > 0.3) {
                        // Sync if drift > 300ms
                        audio.currentTime = targetTime;
                    }
                } else {
                    // Should be stopped
                    if (!audio.paused) {
                        audio.pause();
                    }
                }
            });
        };

        if (isPlaying) {
            interval = setInterval(() => {
                setCurrentTime(t => {
                    const maxTime = duration;
                    if (t >= maxTime) {
                        setTimeout(() => setIsPlaying(false), 0);
                        Object.values(audioRefs.current).forEach(a => a.pause());
                        return 0;
                    }
                    const newTime = t + 0.1;
                    syncAudio(newTime, true);
                    return newTime;
                });
            }, 100);
        } else {
            Object.values(audioRefs.current).forEach(a => a.pause());
        }
        return () => clearInterval(interval);
    }, [isPlaying, duration, setIsPlaying, tracks]); // Keep tracks for now but use closure

    // Update track start time
    const handleUpdateTrack = useCallback((trackId: string, newStartTime: number) => {
        if (!spec || readOnly) return;
        const newTracks = spec.speechTracks?.map(t => {
            if (t.id === trackId) {
                return { ...t, startTime: Math.max(0, Math.round(newStartTime * 10) / 10) };
            }
            return t;
        });
        onUpdate({ ...spec, speechTracks: newTracks });
    }, [spec, onUpdate, readOnly]);

    // Update Keyframe time
    const handleUpdateKeyframe = useCallback((keyframeId: string, newTimeSec: number) => {
        if (!onKeyframesChange || readOnly) return;

        const safeTimeSec = Math.max(0, Math.round(newTimeSec * 100) / 100);

        // Calculate new ratio based on duration (avoid division by zero)
        const currentDuration = targetDuration || panel.videoDuration || 5; // Use targetDuration for ratio calculation if available
        const newRatio = currentDuration > 0 ? safeTimeSec / currentDuration : 0;

        const newKeyframes = keyframes.map(k => {
            if (k.id === keyframeId) {
                return { ...k, timeSec: safeTimeSec, timeRatio: Math.min(newRatio, 1) }; // Clamp ratio to 1? Optional.
            }
            return k;
        });
        onKeyframesChange(newKeyframes);
    }, [keyframes, onKeyframesChange, readOnly, panel.videoDuration, targetDuration]);

    // Update SFX time
    // Note: SFX items don't have unique IDs in current spec, might need index or generation of ID in the future.
    // For now assuming we identify by index or we need to add IDs to SFX. 
    // Checking types/episode.ts... SoundEffectTrigger doesn't have an ID.
    // We might need to use index for now.
    const handleUpdateSfx = useCallback((index: number, newTriggerTime: number) => {
        if (!spec || readOnly) return;
        const newSfx = [...(spec.soundEffects || [])];
        if (newSfx[index]) {
            newSfx[index] = { ...newSfx[index], triggerTime: Math.max(0, Math.round(newTriggerTime * 10) / 10) };
            onUpdate({ ...spec, soundEffects: newSfx });
        }
    }, [spec, onUpdate, readOnly]);

    const { success, error, info } = useToast();

    const handleGenerateSpeech = async () => {
        if (!spec || readOnly || isGenerating) return;
        setIsGenerating(true);
        info("正在请求 TTS 服务生成语音...");

        try {
            // panel comes from props, assuming it has episodeId (casted in parent)
            // @ts-expect-error - panel type compatibility
            const episodeId = panel.episodeId;

            const response = await fetch(`/api/episodes/${episodeId}/audio/generate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    panelId: panel.id,
                    // Auto-detects pending tracks
                })
            });

            if (!response.ok) throw new Error("Generation failed");

            const data = await response.json();
            if (data.success && data.tracks) {
                onUpdate({ ...spec, speechTracks: data.tracks });
                success(`已更新 ${data.tracks.length} 条语音轨道`);
            }
        } catch (err) {
            console.error("Generate speech failed", err);
            error("语音生成失败，请检查网络或重试");
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div className="w-full bg-slate-900 border border-slate-700 rounded-lg overflow-hidden flex flex-col select-none">
            {/* Toolbar */}
            <div className="h-10 bg-slate-800 flex items-center px-2 space-x-2 border-b border-slate-700">
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsPlaying(!isPlaying)}
                    className={cn("text-slate-300 hover:text-white", isPlaying && "text-amber-400")}
                >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </Button>
                <div className="text-xs font-mono text-slate-400">
                    {currentTime.toFixed(1)}s / {duration.toFixed(1)}s
                </div>
                <div className="flex-1" />

                {/* Legend/Info (Optional) */}
                <div className="flex items-center gap-3 text-[10px] text-slate-500 mr-4">
                    <div className="flex items-center gap-1"><ImageIcon className="w-3 h-3" /> 关键帧</div>
                    <div className="flex items-center gap-1"><Music className="w-3 h-3" /> 音效</div>
                    <div className="flex items-center gap-1"><Mic className="w-3 h-3" /> 语音</div>
                </div>

                {tracks.length > 0 && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleGenerateSpeech}
                        disabled={isGenerating || readOnly}
                        className={cn(
                            "text-slate-300 hover:text-white mr-1",
                            tracks.some(t => t.status === 'pending') && "text-amber-400 animate-pulse"
                        )}
                    >
                        <RefreshCw className={cn("w-4 h-4 mr-1", isGenerating && "animate-spin")} />
                        {isGenerating ? "生成中..." : "生成语音"}
                    </Button>
                )}

                <Button
                    variant="ghost"
                    size="sm"
                    onClick={onAIPlan}
                    disabled={!onAIPlan || readOnly || isAIPlanLoading}
                    className={cn(
                        "text-slate-300 hover:text-white",
                        isAIPlanLoading && "cursor-wait opacity-80"
                    )}
                >
                    <Wand2 className={cn("w-4 h-4 mr-1", isAIPlanLoading && "animate-spin")} />
                    {isAIPlanLoading ? "编排中..." : "AI 编排"}
                </Button>
            </div>

            {/* Timeline Area */}
            <div className="relative flex-1 min-h-[200px] overflow-x-auto bg-slate-950" ref={scrollRef}>
                <div style={{ width: Math.max(duration * PIXELS_PER_SECOND + 100, 600) }} className="bg-slate-950 h-full relative pb-4">

                    {/* Ruler */}
                    <div className="h-6 border-b border-slate-800 flex items-end text-[10px] text-slate-500 select-none sticky top-0 bg-slate-950/90 z-20">
                        {Array.from({ length: Math.ceil(duration) + 2 }).map((_, i) => (
                            <div
                                key={i}
                                className="absolute bottom-0 border-l border-slate-800 pl-1 h-3 pointer-events-none"
                                style={{ left: i * PIXELS_PER_SECOND }}
                            >
                                {i}s
                            </div>
                        ))}
                    </div>

                    {/* Grid Lines */}
                    <div className="absolute inset-0 z-0 pointer-events-none">
                        {Array.from({ length: Math.ceil(duration) + 1 }).map((_, i) => (
                            <div
                                key={i}
                                className="absolute top-6 bottom-0 w-px bg-slate-800/30"
                                style={{ left: i * PIXELS_PER_SECOND }}
                            />
                        ))}
                    </div>

                    {/* Duration Limit Marker */}
                    {targetDuration && (
                        <div
                            className="absolute top-6 bottom-0 border-l-2 border-dashed border-amber-500/50 z-10 pointer-events-none group"
                            style={{ left: targetDuration * PIXELS_PER_SECOND }}
                        >
                            <div className="absolute top-2 -translate-x-1/2 bg-amber-500/20 text-amber-500 text-[9px] px-1 rounded backdrop-blur whitespace-nowrap opacity-60 group-hover:opacity-100 transition-opacity">
                                设定时长 {targetDuration}s
                            </div>
                            {/* Overtime dimming area */}
                            <div className="absolute top-0 bottom-0 left-0 w-[9999px] bg-red-900/5 -z-10" />
                        </div>
                    )}

                    {/* Playhead */}
                    <div
                        className="absolute top-0 bottom-0 w-px bg-red-500 z-30 pointer-events-none shadow-[0_0_4px_rgba(239,68,68,0.5)]"
                        style={{ left: currentTime * PIXELS_PER_SECOND }}
                    >
                        <div className="absolute top-0 -translate-x-1/2 -mt-1 text-red-500">▼</div>
                    </div>

                    {/* Tracks Area */}
                    <div className="p-2 space-y-3 z-10 relative">

                        {/* Keyframes Track */}
                        <div className="h-14 relative bg-slate-900/30 rounded border border-slate-800/50">
                            <span className="absolute left-2 top-1.5 text-[9px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
                                <ImageIcon className="w-3 h-3" /> 关键帧
                            </span>
                            {keyframes.map((frame) => (
                                <DraggableKeyframeMarker
                                    key={frame.id}
                                    frame={frame}
                                    onUpdateStartTime={handleUpdateKeyframe}
                                    onPreview={onPreviewImageChange}
                                    readOnly={readOnly}
                                />
                            ))}
                        </div>

                        {/* SFX Track */}
                        <div className="h-10 relative bg-slate-900/30 rounded border border-slate-800/50">
                            <span className="absolute left-2 top-1.5 text-[9px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
                                <Music className="w-3 h-3" /> 音效
                            </span>
                            {sfxTriggers.map((sfx, index) => (
                                <DraggableSfxMarker
                                    key={index} // Use index as fallback ID
                                    index={index}
                                    sfx={sfx}
                                    onUpdateStartTime={handleUpdateSfx}
                                    readOnly={readOnly}
                                />
                            ))}
                        </div>

                        {/* Narration Track Row */}
                        <div className="h-10 relative bg-slate-900/30 rounded border border-slate-800/50">
                            <span className="absolute left-2 top-1.5 text-[9px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
                                <Mic className="w-3 h-3" /> 旁白
                            </span>
                            {tracks.filter(t => t.type === 'narration').map(track => (
                                <DraggableTrackBlock
                                    key={track.id}
                                    track={track}
                                    onUpdateStartTime={handleUpdateTrack}
                                    readOnly={readOnly}
                                />
                            ))}
                        </div>

                        {/* Dialogue Track Row */}
                        <div className="min-h-[50px] relative bg-slate-900/30 rounded border border-slate-800/50">
                            <span className="absolute left-2 top-1.5 text-[9px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
                                <Mic className="w-3 h-3" /> 对话
                            </span>
                            {tracks.filter(t => t.type === 'dialogue').map((track, i) => (
                                <DraggableTrackBlock
                                    key={track.id}
                                    track={track}
                                    topOffset={14 + i * 28}
                                    onUpdateStartTime={handleUpdateTrack}
                                    readOnly={readOnly}
                                />
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ------------------------------------------------------------------
// Internal Components
// ------------------------------------------------------------------

interface DraggableBlockProps {
    startTime: number;
    duration?: number;
    topOffset?: number;
    onUpdate: (newTime: number) => void;
    readOnly?: boolean;
    children: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
    title?: string;
    onHover?: (isHovering: boolean) => void;
}

function DraggableBlock({ startTime, duration = 1, topOffset = 4, onUpdate, readOnly, children, className, style, title, onHover }: DraggableBlockProps) {
    const [isDragging, setIsDragging] = useState(false);
    const [dragOffset, setDragOffset] = useState(0);
    const startXRef = useRef(0);
    const startTimeRef = useRef(startTime);

    const width = duration * PIXELS_PER_SECOND;
    const left = startTime * PIXELS_PER_SECOND;

    const handleMouseDown = useCallback((e: React.MouseEvent) => {
        if (readOnly) return;
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
        startXRef.current = e.clientX;
        startTimeRef.current = startTime;
    }, [readOnly, startTime]);

    useEffect(() => {
        if (!isDragging) return;

        const handleMouseMove = (e: MouseEvent) => {
            const deltaX = e.clientX - startXRef.current;
            setDragOffset(deltaX);
        };

        const handleMouseUp = (e: MouseEvent) => {
            const deltaX = e.clientX - startXRef.current;
            const deltaSeconds = deltaX / PIXELS_PER_SECOND;
            const newStartTime = Math.max(0, startTimeRef.current + deltaSeconds);
            onUpdate(newStartTime);
            setIsDragging(false);
            setDragOffset(0);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, onUpdate]);

    return (
        <div
            className={cn(
                "absolute flex items-center select-none transition-shadow z-10",
                !readOnly && "cursor-grab active:cursor-grabbing",
                isDragging && "z-50",
                className
            )}
            style={{
                left: left + dragOffset,
                width,
                top: topOffset,
                ...style
            }}
            title={title}
            onMouseDown={handleMouseDown}
            onMouseEnter={() => onHover?.(true)}
            onMouseLeave={() => onHover?.(false)}
        >
            {children}
        </div>
    );
}

// ------------------------------------------------------------------

function DraggableTrackBlock({ track, topOffset = 4, onUpdateStartTime, readOnly }: { track: SpeechTrack, topOffset?: number, onUpdateStartTime: (id: string, time: number) => void, readOnly?: boolean }) {
    return (
        <DraggableBlock
            startTime={track.startTime}
            duration={track.duration || 1.0}
            topOffset={topOffset}
            onUpdate={(time) => onUpdateStartTime(track.id, time)}
            readOnly={readOnly}
            className={cn(
                "h-6 rounded px-2 text-xs overflow-hidden border",
                track.type === 'narration'
                    ? "bg-orange-600/40 border-orange-500/50 text-orange-50 hover:bg-orange-600/50"
                    : "bg-indigo-600/40 border-indigo-500/50 text-indigo-50 hover:bg-indigo-600/50",
            )}
            title={`${track.speakerName}: ${track.text}\n[${track.startTime?.toFixed(1)}s - ${((track.startTime || 0) + (track.duration || 0)).toFixed(1)}s]`}
        >
            <div className="truncate font-medium mr-1">{track.speakerName}:</div>
            <div className="truncate opacity-70 flex-1">{track.text}</div>

            {/* Status Indicator */}
            {track.status === 'pending' && <div className="w-2 h-2 rounded-full bg-yellow-500 ml-1 flex-shrink-0" />}
            {track.status === 'generating' && <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse ml-1 flex-shrink-0" />}
            {track.status === 'success' && <div className="w-2 h-2 rounded-full bg-green-500 ml-1 flex-shrink-0" />}
            {track.status === 'failed' && <div className="w-2 h-2 rounded-full bg-red-500 ml-1 flex-shrink-0" />}
        </DraggableBlock>
    )
}

function DraggableKeyframeMarker({ frame, onUpdateStartTime, onPreview, readOnly }: { frame: PanelKeyframe, onUpdateStartTime: (id: string, time: number) => void, onPreview?: (url: string | null) => void, readOnly?: boolean }) {

    return (
        <DraggableBlock
            startTime={frame.timeSec || 0}
            duration={0.5} // Visual width representing a moment
            topOffset={12} // Centered in 56px height track
            onUpdate={(time) => onUpdateStartTime(frame.id, time)}
            readOnly={readOnly}
            onHover={(hover) => onPreview?.(hover ? (frame.imageUrl || null) : null)}
            className="flex flex-col items-center justify-center !overflow-visible w-auto" // Override width
            style={{ width: 'auto' }} // Override inline width style
        >
            <div className="relative group">
                {/* Current position marker */}
                <div className="absolute -top-1 left-1/2 -translate-x-1/2 text-[10px] font-mono text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 rounded px-1 -mt-4 whitespace-nowrap z-50 pointer-events-none">
                    {frame.label ? `${frame.label} - ` : ''}{(frame.timeSec || 0).toFixed(1)}s
                </div>

                <div className={cn(
                    "w-8 h-8 rounded-md border-2 overflow-hidden bg-slate-800 shadow-sm transition-transform hover:scale-110",
                    frame.imageUrl ? "border-amber-500/50" : "border-slate-600 border-dashed"
                )}>
                    {frame.imageUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={frame.imageUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-500 text-[10px]">
                            空
                        </div>
                    )}
                </div>
                {/* Point marker on line */}
                <div className="w-0.5 h-3 bg-amber-500/50 mx-auto mt-0.5 rounded-full" />
            </div>
        </DraggableBlock>
    );
}

// Need 'any' for sfx because loose typing in SoundTrackSpec
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function DraggableSfxMarker({ sfx, index, onUpdateStartTime, readOnly }: { sfx: any, index: number, onUpdateStartTime: (idx: number, time: number) => void, readOnly?: boolean }) {
    const intensityColor = SFX_INTENSITY_COLORS[sfx.intensity || ""] || "bg-slate-500";
    const tooltip = [
        `音效: ${sfx.type || "未命名"}`,
        `触发: ${(sfx.triggerTime || 0).toFixed(1)}s`,
        `强度: ${getSfxIntensityLabel(sfx.intensity)}`,
        sfx.description ? `描述: ${sfx.description}` : ""
    ].filter(Boolean).join(" · ");

    return (
        <DraggableBlock
            startTime={sfx.triggerTime}
            duration={1.0} // 1s visual width
            topOffset={8}
            onUpdate={(time) => onUpdateStartTime(index, time)}
            readOnly={readOnly}
            className="h-6 rounded-full px-2 flex items-center bg-teal-600/40 border border-teal-500/50 text-teal-50 hover:bg-teal-600/50 text-[10px]"
            title={tooltip}
        >
            <span className={cn("w-2 h-2 rounded-full mr-1", intensityColor)} />
            <Music className="w-3 h-3 mr-1 opacity-70" />
            <span className="truncate max-w-[80px]">{sfx.type}</span>
        </DraggableBlock>
    )
}
