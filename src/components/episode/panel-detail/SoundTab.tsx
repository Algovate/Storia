"use client";

import { useState, useMemo } from "react";
import { Volume2, Zap, Loader2 } from "lucide-react";
import type { Panel, SoundDesignSpec } from "@/types/episode";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "@/lib/audio/soundDesign";
import { SoundEffectEditor } from "../SoundEffectEditor";
import { BGMPlanEditor } from "../BGMPlanEditor";
import { NarrativeContentSection } from "./edit-tab/NarrativeContentSection";
import { Button, Separator } from "@/components/ui";
import { useSunoGeneration } from "@/hooks/useSunoGeneration";

interface SoundTabProps {
    panel: Panel;
    hasImage: boolean;
    videoDuration: number;
    onPanelChange: (field: string, value: string) => void;
}

export function SoundTab({
    panel,
    hasImage,
    videoDuration,
    onPanelChange,
}: SoundTabProps) {
    const [isBatchGenerating, setIsBatchGenerating] = useState(false);

    // Parse sound design spec
    const soundDesignSpec = useMemo(() => {
        return parseSoundDesignSpec(
            typeof panel.soundDesignSpec === 'string' ? panel.soundDesignSpec : null
        ) || {};
    }, [panel.soundDesignSpec]);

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
            {/* Narrative Content: Dialogue & Narration */}
            <NarrativeContentSection panel={panel} onPanelChange={onPanelChange} />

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
        </div>
    );
}
