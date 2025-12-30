"use client";

import { useState, useRef, useEffect } from "react";
import { Button, Label } from "@/components/ui";
import {
    Music,
    Loader2,
    Play,
    Pause,
    Volume2,
    Sparkles,
    Check,
    AlertCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useProjectBGM } from "@/hooks/useProjectBGM";
import { BGM_MOODS } from "@/lib/soundDesign";

interface ProjectBGMConfigProps {
    projectId: string;
    onClose?: () => void;
}

export function ProjectBGMConfig({ projectId, onClose }: ProjectBGMConfigProps) {
    const {
        bgmConfig,
        bgmStatus,
        audioUrl,
        projectStyle,
        error,
        isGenerating,
        generateBGM,
        updateConfig,
    } = useProjectBGM({ projectId });

    const [selectedMood, setSelectedMood] = useState<string | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Initialize selected mood from config
    useEffect(() => {
        if (bgmConfig?.mood && !selectedMood) {
            setSelectedMood(bgmConfig.mood);
        }
    }, [bgmConfig?.mood, selectedMood]);

    // Handle audio playback
    const togglePlay = () => {
        if (!audioRef.current || !audioUrl) return;

        if (isPlaying) {
            audioRef.current.pause();
            setIsPlaying(false);
        } else {
            audioRef.current.play();
            setIsPlaying(true);
        }
    };

    // Stop playing when audio ends
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const handleEnded = () => setIsPlaying(false);
        audio.addEventListener('ended', handleEnded);
        return () => audio.removeEventListener('ended', handleEnded);
    }, [audioUrl]);

    const handleMoodSelect = (mood: string) => {
        setSelectedMood(mood);
    };

    const handleGenerate = async () => {
        if (!selectedMood) return;
        await generateBGM(selectedMood);
    };

    const handleVolumeChange = (volume: number) => {
        updateConfig({ volume });
        if (audioRef.current) {
            audioRef.current.volume = volume;
        }
    };

    return (
        <div className="space-y-6 p-4">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Music className="h-5 w-5 text-primary" />
                    <h3 className="font-semibold">项目背景音乐</h3>
                </div>
                {onClose && (
                    <Button variant="ghost" size="sm" onClick={onClose}>
                        关闭
                    </Button>
                )}
            </div>

            {/* Status Banner */}
            {bgmStatus === 'ready' && audioUrl && (
                <div className="flex items-center gap-2 p-3 bg-green-500/10 dark:bg-green-500/20 rounded-lg border border-green-500/30">
                    <Check className="h-4 w-4 text-green-500" />
                    <span className="text-sm text-green-700 dark:text-green-400">
                        BGM 已就绪
                    </span>
                </div>
            )}

            {bgmStatus === 'generating' && (
                <div className="flex items-center gap-2 p-3 bg-blue-500/10 dark:bg-blue-500/20 rounded-lg border border-blue-500/30">
                    <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
                    <span className="text-sm text-blue-700 dark:text-blue-400">
                        正在生成 BGM... 这可能需要 30-60 秒
                    </span>
                </div>
            )}

            {error && (
                <div className="flex items-center gap-2 p-3 bg-red-500/10 dark:bg-red-500/20 rounded-lg border border-red-500/30">
                    <AlertCircle className="h-4 w-4 text-red-500" />
                    <span className="text-sm text-red-700 dark:text-red-400">{error}</span>
                </div>
            )}

            {/* Audio Player */}
            {audioUrl && (
                <div className="p-4 bg-muted/50 rounded-lg space-y-3">
                    <audio ref={audioRef} src={audioUrl} preload="metadata" />

                    <div className="flex items-center gap-3">
                        <Button
                            variant="outline"
                            size="icon"
                            onClick={togglePlay}
                            className="h-10 w-10"
                        >
                            {isPlaying ? (
                                <Pause className="h-5 w-5" />
                            ) : (
                                <Play className="h-5 w-5" />
                            )}
                        </Button>

                        <div className="flex-1">
                            <div className="text-sm font-medium">
                                {bgmConfig?.mood ? BGM_MOODS.find(m => m.value === bgmConfig.mood)?.label || bgmConfig.mood : '背景音乐'}
                            </div>
                            <div className="text-xs text-muted-foreground">
                                {projectStyle || '自定义风格'}
                            </div>
                        </div>
                    </div>

                    {/* Volume Control */}
                    <div className="flex items-center gap-2">
                        <Volume2 className="h-4 w-4 text-muted-foreground" />
                        <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.1"
                            value={bgmConfig?.volume ?? 0.3}
                            onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                            className="flex-1 h-2 bg-muted rounded-full appearance-none cursor-pointer"
                        />
                        <span className="text-xs text-muted-foreground w-8">
                            {Math.round((bgmConfig?.volume ?? 0.3) * 100)}%
                        </span>
                    </div>
                </div>
            )}

            {/* Mood Selection */}
            <div className="space-y-3">
                <Label>选择情绪风格</Label>
                <div className="grid grid-cols-5 gap-2">
                    {BGM_MOODS.map((mood) => (
                        <button
                            key={mood.value}
                            onClick={() => handleMoodSelect(mood.value)}
                            className={cn(
                                "flex flex-col items-center p-2 rounded-lg border transition-all",
                                "hover:border-primary/50 hover:bg-primary/5",
                                selectedMood === mood.value
                                    ? "border-primary bg-primary/10"
                                    : "border-border"
                            )}
                        >
                            <div className={cn(
                                "w-4 h-4 rounded-full mb-1",
                                mood.color
                            )} />
                            <span className="text-xs">{mood.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Generate Button */}
            <Button
                onClick={handleGenerate}
                disabled={!selectedMood || isGenerating}
                className="w-full"
            >
                {isGenerating ? (
                    <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        生成中...
                    </>
                ) : (
                    <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        {audioUrl ? '重新生成 BGM' : '生成 BGM'}
                    </>
                )}
            </Button>

            {/* Settings */}
            {bgmConfig && (
                <div className="space-y-3 pt-3 border-t">
                    <Label className="text-muted-foreground">高级设置</Label>

                    <div className="flex items-center justify-between">
                        <span className="text-sm">自动循环</span>
                        <input
                            type="checkbox"
                            checked={bgmConfig.loopEnabled}
                            onChange={(e) => updateConfig({ loopEnabled: e.target.checked })}
                            className="h-4 w-4"
                        />
                    </div>

                    <div className="flex items-center justify-between">
                        <span className="text-sm">对白压低 (Ducking)</span>
                        <input
                            type="checkbox"
                            checked={bgmConfig.duckingEnabled}
                            onChange={(e) => updateConfig({ duckingEnabled: e.target.checked })}
                            className="h-4 w-4"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <Label className="text-xs">淡入 (秒)</Label>
                            <input
                                type="number"
                                min="0"
                                max="10"
                                step="0.5"
                                value={bgmConfig.fadeInDuration}
                                onChange={(e) => updateConfig({ fadeInDuration: parseFloat(e.target.value) })}
                                className="w-full mt-1 px-2 py-1 text-sm border rounded"
                            />
                        </div>
                        <div>
                            <Label className="text-xs">淡出 (秒)</Label>
                            <input
                                type="number"
                                min="0"
                                max="10"
                                step="0.5"
                                value={bgmConfig.fadeOutDuration}
                                onChange={(e) => updateConfig({ fadeOutDuration: parseFloat(e.target.value) })}
                                className="w-full mt-1 px-2 py-1 text-sm border rounded"
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
