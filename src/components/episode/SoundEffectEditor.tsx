"use client";

import { Button, Card, CardContent, Input } from "@/components/ui";
import { Plus, Music } from "lucide-react";
import { cn } from "@/lib/utils";
import { SoundEffectTrigger } from "@/types/episode";
import { useSoundEffectEditor } from "@/hooks/useSoundEffectEditor";
import { SFXBrowser } from "./sound/SFXBrowser";
import { SFXEffectCard } from "./sound/SFXEffectCard";

interface SoundEffectEditorProps {
    soundEffects: SoundEffectTrigger[];
    videoDuration: number;
    onChange: (effects: SoundEffectTrigger[]) => void;
    panelId?: string;
    projectId?: string;
}

const INTENSITY_COLORS: Record<string, string> = {
    high: "bg-red-500",
    medium: "bg-yellow-500",
    low: "bg-green-500",
};

export function SoundEffectEditor({
    soundEffects,
    videoDuration,
    onChange,
    panelId,
    projectId,
}: SoundEffectEditorProps) {
    const {
        newEffect,
        browserOpen,
        editingIndex,
        generatingIndex,
        isGenerating,
        setNewEffect,
        openBrowser,
        closeBrowser,
        handleSfxSelect,
        addEffect,
        removeEffect,
        updateEffect,
        generateSFX,
        getSfxInfo,
        hasLibrarySFX,
    } = useSoundEffectEditor({
        soundEffects,
        videoDuration,
        onChange,
        panelId,
        projectId,
    });

    const formatTime = (seconds: number): string => `${seconds.toFixed(1)}s`;

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between">
                <label className="text-sm font-medium">音效触发点</label>
                <span className="text-xs text-muted-foreground">
                    视频时长: {formatTime(videoDuration)}
                </span>
            </div>

            {/* Timeline */}
            {videoDuration > 0 && (
                <div className="relative h-16 bg-muted/30 rounded-lg overflow-hidden">
                    {soundEffects.map((effect, index) => {
                        const leftPercent = (effect.triggerTime / videoDuration) * 100;
                        return (
                            <div
                                key={index}
                                className="absolute top-0 bottom-0 w-1 bg-primary cursor-pointer hover:w-2 transition-all"
                                style={{ left: `${leftPercent}%` }}
                                onClick={() => openBrowser(index)}
                            >
                                <div className="absolute -top-1 left-1/2 -translate-x-1/2">
                                    <div className={cn(
                                        "w-2 h-2 rounded-full",
                                        INTENSITY_COLORS[effect.intensity || ""] || "bg-gray-500"
                                    )} />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Effect List */}
            <div className="space-y-2">
                {soundEffects.map((effect, index) => (
                    <SFXEffectCard
                        key={index}
                        effect={effect}
                        index={index}
                        videoDuration={videoDuration}
                        sfxInfo={getSfxInfo(effect.trackId)}
                        isGenerating={isGenerating && generatingIndex === index}
                        showGenerateButton={!!panelId && !!projectId && !hasLibrarySFX(effect.type)}
                        onOpenBrowser={() => openBrowser(index)}
                        onUpdate={(updates) => updateEffect(index, updates)}
                        onRemove={() => removeEffect(index)}
                        onGenerate={() => generateSFX(index)}
                    />
                ))}
            </div>

            {/* Add New Effect */}
            <Card className="border-dashed">
                <CardContent className="p-3">
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 h-8 justify-start text-xs"
                            onClick={() => openBrowser(null)}
                        >
                            <Music className="h-3 w-3 mr-1" />
                            {newEffect.trackId
                                ? getSfxInfo(newEffect.trackId)?.name || "已选择"
                                : "点击选择音效..."}
                        </Button>
                        <div className="flex items-center gap-1 w-24">
                            <Input
                                type="number"
                                step="0.1"
                                min="0"
                                max={videoDuration}
                                value={newEffect.triggerTime || 0}
                                onChange={(e) => setNewEffect({ ...newEffect, triggerTime: parseFloat(e.target.value) || 0 })}
                                className="h-8 text-xs"
                                placeholder="时间"
                            />
                            <span className="text-xs text-muted-foreground">s</span>
                        </div>
                        <select
                            value={newEffect.intensity || "medium"}
                            onChange={(e) => setNewEffect({ ...newEffect, intensity: e.target.value as "low" | "medium" | "high" })}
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
                            disabled={!newEffect.trackId && !newEffect.type}
                        >
                            <Plus className="h-4 w-4" />
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* SFX Browser Modal */}
            {browserOpen && (
                <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-background border rounded-lg shadow-lg w-full max-w-2xl">
                        <div className="flex items-center justify-between border-b p-4">
                            <h3 className="font-semibold">选择音效</h3>
                            <Button variant="ghost" size="sm" onClick={closeBrowser}>✕</Button>
                        </div>
                        <div className="p-4">
                            <SFXBrowser
                                selectedId={editingIndex !== null ? soundEffects[editingIndex]?.trackId : newEffect.trackId}
                                onSelect={handleSfxSelect}
                                maxHeight="350px"
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
