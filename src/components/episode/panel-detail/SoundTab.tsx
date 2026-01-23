"use client";

import { useState, useEffect } from "react";
import { Volume2, Zap, Loader2, AlertCircle } from "lucide-react";
import type { Panel, SoundDesignSpec } from "@/types/episode";
import type { PanelKeyframe } from "@/types/keyframes";
import { serializeSoundDesignSpec } from "@/lib/audio/soundDesign";
import { SoundEffectEditor } from "../SoundEffectEditor";
import { BGMPlanEditor } from "../BGMPlanEditor";
import { NarrativeContentSection } from "./sections/NarrativeContentSection";
import { UnifiedTimelineEditor } from "@/components/episode/audio/UnifiedTimelineEditor";
import { Button, Separator } from "@/components/ui";
import { useSunoGeneration } from "@/hooks/useSunoGeneration";
import { useAudioSettings } from "@/hooks/useAudioSettings";
interface SoundTabProps {
    panel: Panel;
    hasImage: boolean;
    videoDuration: number;
    onPanelChange: (field: string, value: string) => void;
    soundDesignSpec: SoundDesignSpec;
    keyframes: PanelKeyframe[];
    targetDuration?: number;
    isPlaying?: boolean;
    onPlayChange?: (playing: boolean) => void;
    onKeyframesChange?: (frames: PanelKeyframe[]) => void;
    onAIPlan: () => Promise<void>;
    isAIPlanLoading: boolean;
    onPreviewImageChange?: (url: string | null) => void;
}

export function SoundTab({
    panel,
    hasImage,
    videoDuration,
    onPanelChange,
    soundDesignSpec,
    keyframes,
    targetDuration,
    isPlaying,
    onPlayChange,
    onKeyframesChange,
    onAIPlan,
    isAIPlanLoading,
    onPreviewImageChange,
}: SoundTabProps) {
    const [isBatchGenerating, setIsBatchGenerating] = useState(false);
    const { audioEnabled } = useAudioSettings();

    const { generateForPanel, isGenerating: isSunoGenerating } = useSunoGeneration({
        episodeId: panel.episodeId,
        onSuccess: () => {
            setIsBatchGenerating(false);
        },
        onError: () => {
            setIsBatchGenerating(false);
        },
    });

    const handleAutoGenerate = async () => {
        setIsBatchGenerating(true);
        try {
            await generateForPanel(panel.id, { generateBGM: true, generateSFX: true });
        } catch (err) {
            console.error("Failed to generate audio for panel:", err);
        }
    };

    const handleSoundDesignChange = (spec: SoundDesignSpec) => {
        const serialized = serializeSoundDesignSpec(spec);
        onPanelChange("soundDesignSpec", serialized || "");
    };

    if (!hasImage) {
        return (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-2">
                <div className="bg-muted p-2.5 rounded-full">
                    <Volume2 className="h-5 w-5 opacity-50" />
                </div>
                <p className="text-xs">请先生成漫画图片</p>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {/* Narrative Content: Dialogue & Narration - Always visible */}
            <NarrativeContentSection panel={panel} onPanelChange={onPanelChange} />

            {/* Audio generation features - Only visible when audio is enabled */}
            {audioEnabled ? (
                <>
                    <Separator />

                    {/* Unified Timeline Editor */}
                    <div className="space-y-2.5">
                        <div>
                            <h4 className="text-sm font-medium flex items-center gap-2 mb-2">
                                <div className="h-1 w-1 rounded-full bg-primary/50" />
                                时间线编辑器
                            </h4>
                            <p className="text-xs text-muted-foreground mb-2.5">
                                编辑语音轨道、音效和关键帧
                            </p>
                        </div>
                        <UnifiedTimelineEditor
                            panel={panel as any}
                            spec={soundDesignSpec}
                            keyframes={keyframes}
                            targetDuration={targetDuration}
                            isPlaying={isPlaying}
                            onPlayChange={onPlayChange}
                            onUpdate={handleSoundDesignChange}
                            onKeyframesChange={onKeyframesChange}
                            onAIPlan={onAIPlan}
                            isAIPlanLoading={isAIPlanLoading}
                            onPreviewImageChange={onPreviewImageChange}
                        />
                    </div>

                    <Separator />

                    {/* Sound Effects Section */}
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <div>
                                <h4 className="text-sm font-medium flex items-center gap-2">
                                    <div className="h-1 w-1 rounded-full bg-primary/50" />
                                    音效设计
                                </h4>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    为分镜添加音效和背景音乐
                                </p>
                            </div>
                            <Button
                                onClick={handleAutoGenerate}
                                disabled={isBatchGenerating || isSunoGenerating}
                                size="sm"
                                variant="outline"
                                className="h-6.5 px-2 text-[11px] gap-1.5"
                                title="自动分析画面内容并生成音效"
                            >
                                {isBatchGenerating || isSunoGenerating ? (
                                    <>
                                        <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                        生成中...
                                    </>
                                ) : (
                                    <>
                                        <Zap className="h-2.5 w-2.5" />
                                        自动生成
                                    </>
                                )}
                            </Button>
                        </div>
                        <SoundEffectEditor
                            soundEffects={soundDesignSpec.soundEffects || []}
                            videoDuration={videoDuration}
                            onChange={(effects) => {
                                handleSoundDesignChange({
                                    ...soundDesignSpec,
                                    soundEffects: effects,
                                });
                            }}
                            panelId={panel.id}
                            episodeId={panel.episodeId}
                        />
                    </div>

                    <Separator />

                    {/* BGM Section */}
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <div>
                                <h4 className="text-sm font-medium flex items-center gap-2">
                                    <div className="h-1 w-1 rounded-full bg-primary/50" />
                                    背景音乐
                                </h4>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    配置背景音乐的情绪、BPM 和淡入淡出效果
                                </p>
                            </div>
                        </div>
                        <BGMPlanEditor
                            bgm={soundDesignSpec.bgm || null}
                            videoDuration={videoDuration}
                            onChange={(bgm) => {
                                handleSoundDesignChange({
                                    ...soundDesignSpec,
                                    bgm: bgm ?? undefined,
                                });
                            }}
                            panelId={panel.id}
                            episodeId={panel.episodeId}
                        />
                    </div>
                </>
            ) : (
                <>
                    <Separator />
                    <div className="p-4 rounded-lg bg-muted/50 border border-border">
                        <div className="flex items-start gap-3">
                            <AlertCircle className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                            <div className="space-y-1">
                                <p className="text-sm font-medium">音频生成功能已禁用</p>
                                <p className="text-xs text-muted-foreground">
                                    文本输入和字幕功能正常使用。如需启用音频功能，请联系管理员。
                                </p>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div >
    );
}
