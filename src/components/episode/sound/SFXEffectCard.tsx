"use client";

import { useState, useEffect } from "react";
import { Button, Card, CardContent, Input } from "@/components/ui";
import { Trash2, Loader2, Sparkles, Music, Save } from "lucide-react";
import { cn } from "@/lib/utils";
import { SoundEffectTrigger } from "@/types/episode";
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
    index,
    videoDuration,
    sfxInfo,
    isGenerating,
    showGenerateButton,
    onOpenBrowser,
    onUpdate,
    onRemove,
    onGenerate,
}: SFXEffectCardProps) {
    const [showSaveDialog, setShowSaveDialog] = useState(false);
    const [saveName, setSaveName] = useState(effect.description || "");
    const [saveCategory, setSaveCategory] = useState<string>("impact");
    const [isSaving, setIsSaving] = useState(false);
    const [generatedAudio, setGeneratedAudio] = useState<{ url: string; duration: number } | null>(null);

    // If we have a trackId but no sfxInfo, it is a generated SFX that can be saved
    const isGeneratedUnsaved = !!effect.trackId && !sfxInfo;

    // Fetch generated audio URL
    useEffect(() => {
        if (isGeneratedUnsaved && effect.trackId && !generatedAudio) {
            fetch(`/api/suno/track?trackId=${effect.trackId}`)
                .then(res => res.json())
                .then(data => {
                    if (data.track?.audio_url) {
                        setGeneratedAudio({
                            url: data.track.audio_url,
                            duration: data.track.duration || 0
                        });
                    }
                })
                .catch(err => console.error("Failed to load generated audio:", err));
        }
    }, [effect.trackId, isGeneratedUnsaved, generatedAudio]);

    const handleSave = async () => {
        setIsSaving(true);
        try {
            const res = await fetch("/api/library/sfx/save", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    trackId: effect.trackId,
                    name: saveName || effect.description || "Generated SFX", // Fallback name
                    description: effect.description,
                    category: saveCategory,
                    subcategory: "custom",
                    duration: generatedAudio?.duration || 2.0,
                }),
            });

            if (res.ok) {
                setShowSaveDialog(false);
                // Ideally trigger library reload or notify parent
            }
        } catch (error) {
            console.error("Failed to save SFX:", error);
        } finally {
            setIsSaving(false);
        }
    };

    // Construct a temporary SFX object for the player if we have generated audio
    const previewSfx = sfxInfo || (isGeneratedUnsaved && generatedAudio ? {
        id: effect.trackId || "temp",
        name: effect.description || effect.type || "Generated SFX",
        url: generatedAudio.url, // SFXPreviewPlayer needs to support this or we mock it
        category: "custom",
        duration: generatedAudio.duration
    } as any : null);

    const displayName = sfxInfo?.name
        || (isGeneratedUnsaved ? (effect.description || effect.type || "已生成音效") : (effect.type || "选择音效..."));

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
                                    className="flex-1 h-8 justify-start text-xs overflow-hidden text-ellipsis whitespace-nowrap"
                                    onClick={onOpenBrowser}
                                    title={displayName}
                                >
                                    <Music className="h-3 w-3 mr-1 shrink-0" />
                                    <span className="truncate">{displayName}</span>
                                </Button>

                                {/* Preview Player */}
                                {previewSfx && (
                                    <SFXPreviewPlayer sfx={previewSfx} compact />
                                )}

                                {/* Save Button for generated SFX */}
                                {isGeneratedUnsaved && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-8 px-2 text-xs"
                                        title="保存到库"
                                        onClick={() => {
                                            setSaveName(effect.description || "");
                                            setShowSaveDialog(true);
                                        }}
                                    >
                                        <Save className="h-3.5 w-3.5" />
                                    </Button>
                                )}

                                {showGenerateButton && !effect.trackId && (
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
                <div className="mt-2 text-xs text-muted-foreground">
                    {/* Description is now the main label if generated, but we can keep editable description if needed, or maybe merge it. 
                       For now, keeping the input as "details" or specific prompt.
                   */}
                    {!isGeneratedUnsaved && (
                        <Input
                            placeholder="描述（用于生成）"
                            value={effect.description || ""}
                            onChange={(e) => onUpdate({ description: e.target.value })}
                            className="h-7 text-xs"
                        />
                    )}
                    {isGeneratedUnsaved && (
                        <div className="flex items-center gap-2 h-7 px-2 border rounded bg-muted/20 text-muted-foreground truncate" title={effect.description}>
                            <span className="truncate">{effect.description || "无描述"}</span>
                        </div>
                    )}
                </div>

                {/* Save Dialog */}
                {showSaveDialog && (
                    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
                        <div className="bg-background border rounded-lg shadow-lg w-full max-w-md p-4 space-y-4">
                            <h3 className="font-semibold">保存音效到库</h3>
                            <div className="space-y-2">
                                <label className="text-xs font-medium">名称</label>
                                <Input
                                    value={saveName}
                                    onChange={(e) => setSaveName(e.target.value)}
                                    placeholder="音效名称"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-medium">分类</label>
                                <select
                                    value={saveCategory}
                                    onChange={(e) => setSaveCategory(e.target.value)}
                                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                                >
                                    <option value="impact">撞击 (Impact)</option>
                                    <option value="environment">环境 (Environment)</option>
                                    <option value="foley">拟音 (Foley)</option>
                                    <option value="ui">UI</option>
                                    <option value="transition">转场 (Transition)</option>
                                    <option value="emotion">情绪 (Emotion)</option>
                                </select>
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <Button variant="outline" size="sm" onClick={() => setShowSaveDialog(false)}>取消</Button>
                                <Button size="sm" onClick={handleSave} disabled={isSaving}>
                                    {isSaving ? "保存中..." : "保存"}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

export default SFXEffectCard;
