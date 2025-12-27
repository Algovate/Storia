"use client";

import { useState } from "react";
import { Button, Card, CardContent, Input } from "@/components/ui";
import { Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { SoundEffectTrigger } from "@/types/project";
import { SFX_LIBRARY } from "@/lib/musicLibrary";

interface SoundEffectEditorProps {
    soundEffects: SoundEffectTrigger[];
    videoDuration: number;
    onChange: (effects: SoundEffectTrigger[]) => void;
}

export function SoundEffectEditor({
    soundEffects,
    videoDuration,
    onChange,
}: SoundEffectEditorProps) {
    const DEFAULT_NEW_EFFECT: Partial<SoundEffectTrigger> = {
        type: "impact",
        triggerTime: 0,
        intensity: "medium",
    };

    const [newEffect, setNewEffect] = useState<Partial<SoundEffectTrigger>>(DEFAULT_NEW_EFFECT);

    const addEffect = () => {
        if (!newEffect.type || newEffect.triggerTime === undefined) return;

        const effect: SoundEffectTrigger = {
            type: newEffect.type,
            triggerTime: Math.max(0, Math.min(videoDuration, newEffect.triggerTime)),
            intensity: newEffect.intensity || "medium",

            description: newEffect.description,
            trackId: newEffect.trackId, // Ensure trackId is passed
        };

        onChange([...soundEffects, effect]);
        setNewEffect(DEFAULT_NEW_EFFECT);
    };

    const removeEffect = (index: number) => {
        onChange(soundEffects.filter((_, i) => i !== index));
    };

    const updateEffect = (index: number, updates: Partial<SoundEffectTrigger>) => {
        const updated = [...soundEffects];
        updated[index] = { ...updated[index], ...updates };
        onChange(updated);
    };

    const formatTime = (seconds: number): string => `${seconds.toFixed(1)}s`;

    const getIntensityColor = (intensity?: string): string => {
        const colorMap: Record<string, string> = {
            high: "bg-red-500",
            medium: "bg-yellow-500",
            low: "bg-green-500",
        };
        return colorMap[intensity || ""] || "bg-gray-500";
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <label className="text-sm font-medium">音效触发点</label>
                <span className="text-xs text-muted-foreground">
                    视频时长: {formatTime(videoDuration)}
                </span>
            </div>

            {/* Timeline visualization */}
            {videoDuration > 0 && (
                <div className="relative h-16 bg-muted/30 rounded-lg overflow-hidden">
                    {soundEffects.map((effect, index) => {
                        const leftPercent = (effect.triggerTime / videoDuration) * 100;
                        return (
                            <div
                                key={index}
                                className="absolute top-0 bottom-0 w-1 bg-primary"
                                style={{ left: `${leftPercent}%` }}
                            >
                                <div className="absolute -top-1 left-1/2 -translate-x-1/2">
                                    <div className={cn(
                                        "w-2 h-2 rounded-full",
                                        getIntensityColor(effect.intensity)
                                    )} />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Effect list */}
            <div className="space-y-2">
                {soundEffects.map((effect, index) => (
                    <Card key={index} className="border">
                        <CardContent className="p-3">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex-1 grid grid-cols-3 gap-2">
                                    <div>
                                        <label className="text-xs text-muted-foreground">音效</label>
                                        <select
                                            value={effect.trackId || ""}
                                            onChange={(e) => {
                                                const sfx = SFX_LIBRARY.find(s => s.id === e.target.value);
                                                updateEffect(index, {
                                                    trackId: e.target.value,
                                                    type: sfx?.category || "impact"
                                                });
                                            }}
                                            className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                                        >
                                            <option value="">选择音效...</option>
                                            {SFX_LIBRARY.map((sfx) => (
                                                <option key={sfx.id} value={sfx.id}>
                                                    {sfx.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs text-muted-foreground">触发时间</label>
                                        <div className="flex items-center gap-1">
                                            <Input
                                                type="number"
                                                step="0.1"
                                                min="0"
                                                max={videoDuration}
                                                value={effect.triggerTime}
                                                onChange={(e) =>
                                                    updateEffect(index, {
                                                        triggerTime: parseFloat(e.target.value) || 0,
                                                    })
                                                }
                                                className="h-8 text-xs"
                                            />
                                            <span className="text-xs text-muted-foreground">s</span>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-xs text-muted-foreground">强度</label>
                                        <select
                                            value={effect.intensity || "medium"}
                                            onChange={(e) =>
                                                updateEffect(index, {
                                                    intensity: e.target.value as "low" | "medium" | "high",
                                                })
                                            }
                                            className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                                        >
                                            <option value="low">低</option>
                                            <option value="medium">中</option>
                                            <option value="high">高</option>
                                        </select>
                                    </div>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => removeEffect(index)}
                                    className="h-8 w-8 p-0"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                            <div className="mt-2">
                                <Input
                                    placeholder="描述（可选）"
                                    value={effect.description || ""}
                                    onChange={(e) =>
                                        updateEffect(index, { description: e.target.value })
                                    }
                                    className="h-7 text-xs"
                                />
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Add new effect */}
            <Card className="border-dashed">
                <CardContent className="p-3">
                    <div className="flex items-center gap-2">
                        <select
                            value={newEffect.trackId || ""}
                            onChange={(e) => {
                                const sfx = SFX_LIBRARY.find(s => s.id === e.target.value);
                                setNewEffect({
                                    ...newEffect,
                                    trackId: e.target.value,
                                    type: sfx?.category || "impact"
                                });
                            }}
                            className="flex-1 h-8 rounded-md border border-input bg-background px-2 text-xs"
                        >
                            <option value="">选择音效...</option>
                            {SFX_LIBRARY.map((sfx) => (
                                <option key={sfx.id} value={sfx.id}>
                                    {sfx.name}
                                </option>
                            ))}
                        </select>
                        <div className="flex items-center gap-1 w-24">
                            <Input
                                type="number"
                                step="0.1"
                                min="0"
                                max={videoDuration}
                                value={newEffect.triggerTime || 0}
                                onChange={(e) =>
                                    setNewEffect({
                                        ...newEffect,
                                        triggerTime: parseFloat(e.target.value) || 0,
                                    })
                                }
                                className="h-8 text-xs"
                                placeholder="时间"
                            />
                            <span className="text-xs text-muted-foreground">s</span>
                        </div>
                        <select
                            value={newEffect.intensity || "medium"}
                            onChange={(e) =>
                                setNewEffect({
                                    ...newEffect,
                                    intensity: e.target.value as "low" | "medium" | "high",
                                })
                            }
                            className="w-20 h-8 rounded-md border border-input bg-background px-2 text-xs"
                        >
                            <option value="low">低</option>
                            <option value="medium">中</option>
                            <option value="high">高</option>
                        </select>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={addEffect}
                            className="h-8"
                        >
                            <Plus className="h-4 w-4" />
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

