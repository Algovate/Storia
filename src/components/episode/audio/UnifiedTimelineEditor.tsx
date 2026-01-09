"use client";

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

import {
    PIXELS_PER_SECOND
} from "./timeline/constants";
import { DraggableKeyframeMarker } from "./timeline/DraggableKeyframeMarker";
import { DraggableSfxMarker } from "./timeline/DraggableSfxMarker";
import { DraggableTrackBlock } from "./timeline/DraggableTrackBlock";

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


