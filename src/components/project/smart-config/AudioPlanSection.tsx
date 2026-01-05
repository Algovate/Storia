"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui";
import { Loader2, Play, Square, Music } from "lucide-react";
import type { Panel } from "@/types/project";
import type { AudioDirectorSegment } from "@/types/audioDirectorPlan";
import { parseSoundDesignSpec } from "@/lib/audio/sfxUtils";

// Mood to sample audio mapping (using existing generated BGM samples)
const MOOD_SAMPLE_MAP: Record<string, string> = {
    tense: "/music/bgm_sample_tense.mp3",
    sad: "/music/bgm_sample_sad.mp3",
    epic: "/music/bgm_sample_epic.mp3",
    calm: "/music/bgm_sample_calm.mp3",
    mysterious: "/music/bgm_sample_mysterious.mp3",
    happy: "/music/bgm_sample_happy.mp3",
    romantic: "/music/bgm_sample_romantic.mp3",
    action: "/music/bgm_sample_epic.mp3", // fallback to epic
    suspense: "/music/bgm_sample_tense.mp3", // fallback to tense
};

interface AudioPlanSectionProps {
    audioSegments: AudioDirectorSegment[];
    panelMap: Map<string, Panel>;
    isApplyingAudioPlan: boolean;
    isGeneratingAudioBgm: boolean;
    onApplyAudioPlan: () => void;
    onGenerateAudioBgm: () => void;
}

export function AudioPlanSection({
    audioSegments,
    panelMap,
    isApplyingAudioPlan,
    isGeneratingAudioBgm,
    onApplyAudioPlan,
    onGenerateAudioBgm,
}: AudioPlanSectionProps) {
    const [playingSegmentId, setPlayingSegmentId] = useState<string | null>(null);
    const [loadingSegmentId, setLoadingSegmentId] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Stop audio when unmounting
    useEffect(() => {
        return () => {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
            }
        };
    }, []);

    const handlePreview = (segment: AudioDirectorSegment) => {
        if (playingSegmentId === segment.segmentId) {
            // Stop
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
            }
            setPlayingSegmentId(null);
            return;
        }

        // First, check if there's a generated trackId
        const startPanel = panelMap.get(segment.startPanelId);
        const rawSpec = startPanel?.soundDesignSpec;
        const spec = typeof rawSpec === 'string' ? parseSoundDesignSpec(rawSpec) : rawSpec;
        const trackId = spec?.bgm?.trackId;

        let url: string;
        if (trackId) {
            // Use generated BGM
            url = `/music/bgm_${trackId}.mp3`;
        } else {
            // Use mood-based sample
            const mood = segment.mood?.toLowerCase() || "calm";
            url = MOOD_SAMPLE_MAP[mood] || MOOD_SAMPLE_MAP.calm;
        }

        if (audioRef.current) {
            audioRef.current.pause();
        }

        setLoadingSegmentId(segment.segmentId);

        const audio = new Audio(url);
        audio.oncanplaythrough = () => {
            setLoadingSegmentId(null);
            setPlayingSegmentId(segment.segmentId);
        };
        audio.onended = () => setPlayingSegmentId(null);
        audio.onerror = () => {
            setLoadingSegmentId(null);
            setPlayingSegmentId(null);
            // If generated BGM failed, try mood sample
            if (trackId) {
                const mood = segment.mood?.toLowerCase() || "calm";
                const fallbackUrl = MOOD_SAMPLE_MAP[mood] || MOOD_SAMPLE_MAP.calm;
                const fallbackAudio = new Audio(fallbackUrl);
                fallbackAudio.onended = () => setPlayingSegmentId(null);
                fallbackAudio.onerror = () => setPlayingSegmentId(null);
                audioRef.current = fallbackAudio;
                fallbackAudio.play().catch(() => setPlayingSegmentId(null));
                setPlayingSegmentId(segment.segmentId);
            }
        };

        audioRef.current = audio;
        audio.play().catch(e => {
            console.error("Play failed", e);
            setLoadingSegmentId(null);
            setPlayingSegmentId(null);
        });
    };

    return (
        <div className="mt-3 border rounded-lg p-3 bg-muted/10">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Music className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium">音频计划</span>
                </div>
                <span className="text-xs text-muted-foreground">
                    {audioSegments.length ? `${audioSegments.length} 段` : "未生成"}
                </span>
            </div>

            {audioSegments.length ? (
                <>
                    <div className="mt-2 space-y-1">
                        {audioSegments.slice(0, 5).map(segment => {
                            const startPanel = panelMap.get(segment.startPanelId);
                            const startOrder = startPanel?.order;
                            const endOrder = panelMap.get(segment.endPanelId)?.order;
                            const rangeLabel = Number.isFinite(startOrder) && Number.isFinite(endOrder)
                                ? `#${startOrder! + 1} - #${endOrder! + 1}`
                                : "分镜范围未知";

                            // Check if there's a generated track
                            const rawSpec = startPanel?.soundDesignSpec;
                            const spec = typeof rawSpec === 'string' ? parseSoundDesignSpec(rawSpec) : rawSpec;
                            const hasGeneratedTrack = !!spec?.bgm?.trackId;

                            const isPlaying = playingSegmentId === segment.segmentId;
                            const isLoading = loadingSegmentId === segment.segmentId;

                            return (
                                <div key={segment.segmentId} className="flex items-center justify-between text-xs bg-background/70 px-2 py-1.5 rounded-md group hover:bg-background transition-colors">
                                    <div className="flex items-center gap-2">
                                        <span className="text-muted-foreground min-w-[60px]">{rangeLabel}</span>
                                        <span className="font-medium text-foreground/80">{segment.mood}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="flex items-center gap-1.5 w-24">
                                            {/* Energy Bar visualization */}
                                            <div className="h-1.5 flex-1 bg-muted rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-purple-500 rounded-full"
                                                    style={{ width: `${(segment.energy || 0.5) * 100}%` }}
                                                />
                                            </div>
                                            <span className="text-[10px] text-muted-foreground tabular-nums opacity-0 group-hover:opacity-100 transition-opacity">
                                                {segment.bpmRange?.[0]}-{segment.bpmRange?.[1]} BPM
                                            </span>
                                        </div>

                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className={`h-5 w-5 ml-1 ${isPlaying ? 'text-primary bg-primary/10' : 'hover:text-primary hover:bg-primary/10'}`}
                                            onClick={() => handlePreview(segment)}
                                            disabled={isLoading}
                                            title={hasGeneratedTrack ? "播放已生成BGM" : "试听参考音乐"}
                                        >
                                            {isLoading ? (
                                                <Loader2 className="h-3 w-3 animate-spin" />
                                            ) : isPlaying ? (
                                                <Square className="h-3 w-3 fill-current" />
                                            ) : (
                                                <Play className="h-3 w-3 fill-current" />
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                        {audioSegments.length > 5 && (
                            <div className="text-[11px] text-muted-foreground pl-2">… 其余 {audioSegments.length - 5} 段</div>
                        )}
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={onApplyAudioPlan}
                            disabled={isApplyingAudioPlan}
                        >
                            {isApplyingAudioPlan && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
                            重新应用音频计划
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={onGenerateAudioBgm}
                            disabled={isGeneratingAudioBgm}
                        >
                            {isGeneratingAudioBgm && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
                            生成分段 BGM
                        </Button>
                    </div>
                </>
            ) : (
                <div className="text-xs text-muted-foreground mt-2">
                    先运行"智能导演 · 仅音频"生成分段计划
                </div>
            )}
        </div>
    );
}
