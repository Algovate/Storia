"use client";

import { useState, useEffect } from "react";
import { Button, Label, Input } from "@/components/ui";
import {
    Music,
    Loader2,
    Check,
    AlertCircle,
    Sparkles,
    Repeat,
    AudioLines,
    X
} from "lucide-react";
import { useEpisodeBGM } from "@/hooks/useEpisodeBGM";
import { BGM_MOODS } from "@/lib/audio/soundDesign";
import { BGMMoodSelector } from "./BGMMoodSelector";
import { BGMPlayer } from "./BGMPlayer";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/infra/utils";

interface EpisodeBGMConfigProps {
    episodeId: string;
    onClose?: () => void;
}

export function EpisodeBGMConfig({ episodeId, onClose }: EpisodeBGMConfigProps) {
    const {
        bgmConfig,
        bgmStatus,
        audioUrl,
        episodeStyle,
        isGenerating,
        error: hookError,
        generateBGM,
        updateConfig
    } = useEpisodeBGM({ episodeId: episodeId });

    const [selectedMood, setSelectedMood] = useState<string | null>(null);

    // Initialize selected mood from config
    useEffect(() => {
        if (bgmConfig?.mood && !selectedMood) {
            setSelectedMood(bgmConfig.mood);
        }
    }, [bgmConfig?.mood, selectedMood]);

    const handleMoodSelect = (mood: string) => {
        setSelectedMood(mood);
    };

    const handleGenerate = async () => {
        if (!selectedMood) return;
        await generateBGM(selectedMood);
    };

    const handleVolumeChange = (volume: number) => {
        updateConfig({ volume });
    };

    return (
        <div className="space-y-5 p-5">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-gradient-to-br from-primary/20 to-primary/5">
                        <Music className="h-4 w-4 text-primary" />
                    </div>
                    <h3 className="font-semibold text-base">剧集背景音乐</h3>
                </div>
                {onClose && (
                    <button
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                        <X className="h-4 w-4" />
                    </button>
                )}
            </div>

            {/* Status Banner */}
            {bgmStatus === 'ready' && audioUrl && (
                <div className="flex items-center gap-2.5 p-3 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                    <div className="p-1 rounded-full bg-emerald-500/20">
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                        BGM 已就绪
                    </span>
                </div>
            )}

            {bgmStatus === 'generating' && (
                <div className="flex items-center gap-2.5 p-3 bg-blue-500/10 rounded-xl border border-blue-500/20">
                    <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
                    <span className="text-sm font-medium text-blue-700 dark:text-blue-400">
                        正在生成 BGM... 这可能需要 30-60 秒
                    </span>
                </div>
            )}

            {hookError && (
                <div className="flex items-center gap-2.5 p-3 bg-red-500/10 rounded-xl border border-red-500/20">
                    <AlertCircle className="h-4 w-4 text-red-500" />
                    <span className="text-sm text-red-700 dark:text-red-400">{hookError}</span>
                </div>
            )}

            {/* Audio Player */}
            {audioUrl && (
                <BGMPlayer
                    audioUrl={audioUrl}
                    title={bgmConfig?.mood ? BGM_MOODS.find(m => m.value === bgmConfig.mood)?.label || bgmConfig.mood : '背景音乐'}
                    subtitle={episodeStyle || '自定义风格'}
                    volume={bgmConfig?.volume ?? 0.3}
                    onVolumeChange={handleVolumeChange}
                />
            )}

            {/* Mood Selection */}
            <BGMMoodSelector
                selectedMood={selectedMood}
                onSelect={handleMoodSelect}
            />

            {/* Generate Button */}
            <Button
                onClick={handleGenerate}
                disabled={!selectedMood || isGenerating}
                className={cn(
                    "w-full h-11 text-sm font-medium rounded-xl transition-all duration-200",
                    "bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary",
                    "shadow-md hover:shadow-lg hover:shadow-primary/20",
                    "disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
                )}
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

            {/* Advanced Settings */}
            {bgmConfig && (
                <div className="space-y-3 pt-4 border-t border-border/50">
                    <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                        高级设置
                    </Label>

                    {/* Toggle Options */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between p-3 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors">
                            <div className="flex items-center gap-3">
                                <Repeat className={cn(
                                    "h-4 w-4 transition-colors",
                                    bgmConfig.loopEnabled ? "text-primary" : "text-muted-foreground"
                                )} />
                                <span className="text-sm font-medium">自动循环</span>
                            </div>
                            <Switch
                                checked={bgmConfig.loopEnabled}
                                onCheckedChange={(checked) => updateConfig({ loopEnabled: checked })}
                            />
                        </div>

                        <div className="flex items-center justify-between p-3 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors">
                            <div className="flex items-center gap-3">
                                <AudioLines className={cn(
                                    "h-4 w-4 transition-colors",
                                    bgmConfig.duckingEnabled ? "text-primary" : "text-muted-foreground"
                                )} />
                                <div>
                                    <span className="text-sm font-medium">对白压低</span>
                                    <span className="text-xs text-muted-foreground ml-1.5">(Ducking)</span>
                                </div>
                            </div>
                            <Switch
                                checked={bgmConfig.duckingEnabled}
                                onCheckedChange={(checked) => updateConfig({ duckingEnabled: checked })}
                            />
                        </div>
                    </div>

                    {/* Fade Duration Inputs */}
                    <div className="grid grid-cols-2 gap-3 pt-1">
                        <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">淡入 (秒)</Label>
                            <Input
                                type="number"
                                min="0"
                                max="10"
                                step="0.5"
                                value={bgmConfig.fadeInDuration}
                                onChange={(e) => updateConfig({ fadeInDuration: parseFloat(e.target.value) })}
                                className="h-9 text-sm"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">淡出 (秒)</Label>
                            <Input
                                type="number"
                                min="0"
                                max="10"
                                step="0.5"
                                value={bgmConfig.fadeOutDuration}
                                onChange={(e) => updateConfig({ fadeOutDuration: parseFloat(e.target.value) })}
                                className="h-9 text-sm"
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
