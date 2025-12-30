"use client";

import { Button, Card, CardContent, Input } from "@/components/ui";
import { Trash2, Loader2, Sparkles, Music } from "lucide-react";
import { cn } from "@/lib/utils";
import { SoundEffectTrigger } from "@/types/project";
import { EnhancedSoundEffect } from "@/lib/audio/sfxCategories";
import { SFXPreviewPlayer } from "./SFXPreviewPlayer";

interface SFXEffectCardProps {
    effect: SoundEffectTrigger;
    index: number;
    videoDuration: number;
    sfxInfo?: EnhancedSoundEffect;
    isGenerating: boolean;
    showGenerateButton: boolean;
    onOpenBrowser: () => void;
    onUpdate: (updates: Partial<SoundEffectTrigger>) => void;
    onRemove: () => void;
    onGenerate: () => void;
}

const INTENSITY_COLORS: Record<string, string> = {
    high: "bg-red-500",
    medium: "bg-yellow-500",
    low: "bg-green-500",
};

export function SFXEffectCard({
    effect,
    videoDuration,
    sfxInfo,
    isGenerating,
    showGenerateButton,
    onOpenBrowser,
    onUpdate,
    onRemove,
    onGenerate,
}: SFXEffectCardProps) {
    return (
        <Card className="border">
            <CardContent className="p-3">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex-1 grid grid-cols-3 gap-2">
                        {/* SFX Selection */}
                        <div>
                            <label className="text-xs text-muted-foreground">音效</label>
                            <div className="flex gap-1">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="flex-1 h-8 justify-start text-xs"
                                    onClick={onOpenBrowser}
                                >
                                    <Music className="h-3 w-3 mr-1" />
                                    {sfxInfo?.name || effect.type || "选择音效..."}
                                </Button>
                                {sfxInfo && (
                                    <SFXPreviewPlayer sfx={sfxInfo} compact />
                                )}
                                {showGenerateButton && (
                                    <Button
                                        onClick={onGenerate}
                                        disabled={isGenerating}
                                        size="sm"
                                        variant="outline"
                                        className="h-8 px-2 text-xs"
                                        title="使用 AI 生成"
                                    >
                                        {isGenerating ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                        ) : (
                                            <Sparkles className="h-3 w-3" />
                                        )}
                                    </Button>
                                )}
                            </div>
                        </div>

                        {/* Trigger Time */}
                        <div>
                            <label className="text-xs text-muted-foreground">触发时间</label>
                            <div className="flex items-center gap-1">
                                <Input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    max={videoDuration}
                                    value={effect.triggerTime}
                                    onChange={(e) => onUpdate({ triggerTime: parseFloat(e.target.value) || 0 })}
                                    className="h-8 text-xs"
                                />
                                <span className="text-xs text-muted-foreground">s</span>
                            </div>
                        </div>

                        {/* Intensity */}
                        <div>
                            <label className="text-xs text-muted-foreground">强度</label>
                            <select
                                value={effect.intensity || "medium"}
                                onChange={(e) => onUpdate({ intensity: e.target.value as "low" | "medium" | "high" })}
                                className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                            >
                                <option value="low">低</option>
                                <option value="medium">中</option>
                                <option value="high">高</option>
                            </select>
                        </div>
                    </div>

                    {/* Remove Button */}
                    <Button variant="ghost" size="sm" onClick={onRemove} className="h-8 w-8 p-0">
                        <Trash2 className="h-4 w-4" />
                    </Button>
                </div>

                {/* Description */}
                <div className="mt-2">
                    <Input
                        placeholder="描述（可选）"
                        value={effect.description || ""}
                        onChange={(e) => onUpdate({ description: e.target.value })}
                        className="h-7 text-xs"
                    />
                </div>
            </CardContent>
        </Card>
    );
}

export default SFXEffectCard;
