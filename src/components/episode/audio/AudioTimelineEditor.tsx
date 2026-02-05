import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { SoundDesignSpec, SpeechTrack, PanelData } from "@/types/episode";
import { Button } from "@/components/ui/Button";
import { Play, Pause, Plus, Wand2, RefreshCw } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface AudioTimelineEditorProps {
    panel: PanelData;
    spec: SoundDesignSpec | null;
    onUpdate: (newSpec: SoundDesignSpec) => void;
    onAIPlan?: () => void;
    readOnly?: boolean;
}

const PIXELS_PER_SECOND = 40;

export function AudioTimelineEditor({ panel, spec, onUpdate, onAIPlan, readOnly }: AudioTimelineEditorProps) {
    const [duration, setDuration] = useState(panel.videoDuration || 10.0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const scrollRef = useRef<HTMLDivElement>(null);
    const audioRefs = useRef<Record<string, HTMLAudioElement>>({});

    // Ensure tracks exist, fallback to empty array
    const tracks = useMemo(() => spec?.speechTracks || [], [spec?.speechTracks]);

    // Calculate dynamic duration based on tracks & Initialize Audio
    useEffect(() => {
        if (tracks.length > 0) {
            const maxEndTime = Math.max(...tracks.map(t => t.startTime + (t.duration || 1)));
            setDuration(Math.max(panel.videoDuration || 5, maxEndTime + 1));
        }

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

    }, [tracks, panel.videoDuration]);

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

        // Sync Audio States immediately when effect runs/re-runs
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
                    if (t >= duration) {
                        setIsPlaying(false);
                        // Pause all on stop
                        Object.values(audioRefs.current).forEach(a => a.pause());
                        return 0;
                    }
                    const newTime = t + 0.1;
                    syncAudio(newTime, true);
                    return newTime;
                });
            }, 100);
        } else {
            // Ensure all paused when stopped
            Object.values(audioRefs.current).forEach(a => a.pause());
        }
        return () => clearInterval(interval);
    }, [isPlaying, duration, tracks]);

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

    const handleGenerateSpeech = async () => {
        if (!spec || readOnly || isGenerating) return;
        setIsGenerating(true);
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
            }
        } catch (error) {
            console.error("Generate speech failed", error);
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div className="w-full bg-slate-900 border border-slate-700 rounded-lg overflow-hidden flex flex-col">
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
                {tracks.length === 0 && (
                    <span className="text-xs text-slate-500 italic">暂无语音轨道</span>
                )}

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

                <Button variant="ghost" size="sm" onClick={onAIPlan} disabled={!onAIPlan || readOnly}>
                    <Wand2 className="w-4 h-4 mr-1" /> AI 智能规划
                </Button>
            </div>

            {/* Timeline Area */}
            <div className="relative flex-1 min-h-[150px] overflow-x-auto bg-slate-950" ref={scrollRef}>
                <div style={{ width: Math.max(duration * PIXELS_PER_SECOND + 100, 600) }} className="bg-slate-950 h-full relative">

                    {/* Ruler */}
                    <div className="h-6 border-b border-slate-800 flex items-end text-[10px] text-slate-500 select-none">
                        {Array.from({ length: Math.ceil(duration) + 2 }).map((_, i) => (
                            <div
                                key={i}
                                className="absolute bottom-0 border-l border-slate-800 pl-1 h-3"
                                style={{ left: i * PIXELS_PER_SECOND }}
                            >
                                {i}s
                            </div>
                        ))}
                    </div>

                    {/* Playhead */}
                    <div
                        className="absolute top-0 bottom-0 w-px bg-red-500 z-10 pointer-events-none"
                        style={{ left: currentTime * PIXELS_PER_SECOND }}
                    />

                    {/* Tracks Area */}
                    <div className="p-2 space-y-2">
                        {/* Narration Track Row */}
                        <div className="h-10 relative bg-slate-900/50 rounded border border-slate-800/50">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-500 uppercase tracking-wider">旁白</span>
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
                        <div className="min-h-[60px] relative bg-slate-900/50 rounded border border-slate-800/50">
                            <span className="absolute left-2 top-1 text-[10px] text-slate-500 uppercase tracking-wider">对话</span>
                            {tracks.filter(t => t.type === 'dialogue').map((track, i) => (
                                <DraggableTrackBlock
                                    key={track.id}
                                    track={track}
                                    topOffset={16 + i * 28}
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

interface DraggableTrackBlockProps {
    track: SpeechTrack;
    topOffset?: number;
    onUpdateStartTime: (id: string, newStartTime: number) => void;
    readOnly?: boolean;
}

function DraggableTrackBlock({ track, topOffset = 4, onUpdateStartTime, readOnly }: DraggableTrackBlockProps) {
    const [isDragging, setIsDragging] = useState(false);
    const [dragOffset, setDragOffset] = useState(0);
    const blockRef = useRef<HTMLDivElement>(null);
    const startXRef = useRef(0);
    const startTimeRef = useRef(track.startTime);

    const width = (track.duration || 1.0) * PIXELS_PER_SECOND;
    const left = track.startTime * PIXELS_PER_SECOND;

    const handleMouseDown = useCallback((e: React.MouseEvent) => {
        if (readOnly) return;
        e.preventDefault();
        setIsDragging(true);
        startXRef.current = e.clientX;
        startTimeRef.current = track.startTime;
    }, [readOnly, track.startTime]);

    useEffect(() => {
        if (!isDragging) return;

        const handleMouseMove = (e: MouseEvent) => {
            const deltaX = e.clientX - startXRef.current;
            const deltaSeconds = deltaX / PIXELS_PER_SECOND;
            setDragOffset(deltaX);
        };

        const handleMouseUp = (e: MouseEvent) => {
            const deltaX = e.clientX - startXRef.current;
            const deltaSeconds = deltaX / PIXELS_PER_SECOND;
            const newStartTime = startTimeRef.current + deltaSeconds;
            onUpdateStartTime(track.id, newStartTime);
            setIsDragging(false);
            setDragOffset(0);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, track.id, onUpdateStartTime]);

    return (
        <div
            ref={blockRef}
            className={cn(
                "absolute h-6 rounded px-2 flex items-center text-xs overflow-hidden border select-none transition-shadow",
                track.type === 'narration'
                    ? "bg-orange-600/40 border-orange-500/50 text-orange-50 hover:bg-orange-600/50"
                    : "bg-indigo-600/40 border-indigo-500/50 text-indigo-50 hover:bg-indigo-600/50",
                isDragging && "shadow-lg ring-2 ring-white/30 z-20",
                !readOnly && "cursor-grab active:cursor-grabbing"
            )}
            style={{
                left: left + dragOffset,
                width,
                top: topOffset
            }}
            title={`${track.speakerName}: ${track.text}\n[${track.startTime?.toFixed(1)}s - ${((track.startTime || 0) + (track.duration || 0)).toFixed(1)}s]`}
            onMouseDown={handleMouseDown}
        >
            <div className="truncate font-medium mr-1">{track.speakerName}:</div>
            <div className="truncate opacity-70 flex-1">{track.text}</div>

            {/* Status Indicator */}
            {track.status === 'pending' && <div className="w-2 h-2 rounded-full bg-yellow-500 ml-1 flex-shrink-0" />}
            {track.status === 'generating' && <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse ml-1 flex-shrink-0" />}
            {track.status === 'success' && <div className="w-2 h-2 rounded-full bg-green-500 ml-1 flex-shrink-0" />}
            {track.status === 'failed' && <div className="w-2 h-2 rounded-full bg-red-500 ml-1 flex-shrink-0" />}
        </div>
    );
}
