"use client";

import { useState } from "react";
import { Input, Label, Button } from "@/components/ui";
import { Music, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { BGMPlan } from "@/types/project";
import { getBPMRangeForMood, BGM_MOODS } from "@/lib/soundDesign";
import { BGM_LIBRARY } from "@/lib/musicLibrary";
import { useSunoGeneration } from "@/hooks/useSunoGeneration";

interface BGMPlanEditorProps {
    bgm: BGMPlan | null | undefined;
    videoDuration: number;
    onChange: (bgm: BGMPlan | null) => void;
    panelId?: string;
    projectId?: string;
}

export function BGMPlanEditor({
    bgm,
    videoDuration,
    onChange,
    panelId,
    projectId,
}: BGMPlanEditorProps) {
    const [isGeneratingBGM, setIsGeneratingBGM] = useState(false);

    const { generateForPanel, error: generationError } = useSunoGeneration({
        projectId: projectId || "",
        onSuccess: (result) => {
            const bgmTask = result.tasks.find(t => t.type === 'BGM');
            if (bgmTask?.trackId) {
                onChange({ ...currentBgm, trackId: bgmTask.trackId });
            }
            setIsGeneratingBGM(false);
        },
        onError: () => {
            setIsGeneratingBGM(false);
        },
    });

    const getDefaultBGM = (): BGMPlan => ({
        mood: "calm",
        bpmRange: [60, 80],
        entryPoint: 0,
        climaxPoint: videoDuration * 0.6,
        fadeIn: true,
        fadeOut: false,
    });

    const currentBgm = bgm || getDefaultBGM();
    const action = currentBgm.action || 'continue'; // Default to continue if undefined (legacy)

    const updateBgm = (updates: Partial<BGMPlan>) => {
        const updated = { ...currentBgm, ...updates };
        onChange(updated);
    };

    const handleMoodChange = (mood: string) => {
        const bpmRange = getBPMRangeForMood(mood);
        updateBgm({ mood, bpmRange });
    };

    const handleGenerateBGM = async () => {
        if (!panelId || !projectId) return;

        // Ensure mood is set before generating
        if (!currentBgm.mood) {
            // Default to calm if no mood is set
            updateBgm({ mood: "calm" });
        }

        setIsGeneratingBGM(true);
        try {
            await generateForPanel(panelId, { generateBGM: true, generateSFX: false });
        } catch (err) {
            console.error("Failed to generate BGM:", err);
            setIsGeneratingBGM(false);
        }
    };

    // Can generate if: action is 'override', has panelId and projectId
    // Mood will be set to default if not provided
    const canGenerate = action === 'override' && !!panelId && !!projectId;

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2">
                <Music className="h-4 w-4" />
                <label className="text-sm font-medium">BGM 规划</label>
            </div>

            {/* Action Selection */}
            <div className="flex gap-2 p-1 bg-muted rounded-lg">
                {[
                    { value: 'project', label: '项目BGM' },
                    { value: 'override', label: '覆盖' },
                    { value: 'silence', label: '静音' },
                ].map((opt) => (
                    <button
                        key={opt.value}
                        onClick={() => updateBgm({ action: opt.value as 'project' | 'override' | 'silence' })}
                        className={cn(
                            "flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                            action === opt.value
                                ? "bg-background shadow-sm text-foreground"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                    >
                        {opt.label}
                    </button>
                ))}
            </div>

            {/* Action-specific content */}
            {(action === 'project' || action === 'continue') ? (
                <div className="text-xs text-muted-foreground text-center py-4 bg-muted/20 rounded-lg flex flex-col items-center gap-2">
                    <Music className="h-5 w-5 text-primary" />
                    <span>使用项目级背景音乐</span>
                    <span className="text-[10px]">在工具栏 BGM 按钮配置</span>
                </div>
            ) : action === 'silence' ? (
                <div className="text-xs text-muted-foreground text-center py-4 bg-muted/20 rounded-lg">
                    在此分镜不播放背景音乐
                </div>
            ) : action === 'stop' ? (
                <div className="text-xs text-muted-foreground text-center py-4 bg-muted/20 rounded-lg">
                    在此处停止背景音乐
                </div>
            ) : action === 'override' ? (
                <>
                    {/* Track Selection */}
                    <div>
                        <Label className="text-xs text-muted-foreground mb-2 block">选择曲目</Label>
                        <div className="flex gap-2">
                            <select
                                value={currentBgm.trackId || ""}
                                onChange={(e) => updateBgm({ trackId: e.target.value })}
                                className="flex-1 h-8 text-xs bg-background border border-input rounded-md px-2"
                            >
                                <option value="">-- 自动匹配情绪或生成新 BGM --</option>
                                {BGM_LIBRARY.map(track => (
                                    <option key={track.id} value={track.id}>
                                        {track.name} ({track.mood})
                                    </option>
                                ))}
                            </select>
                            {canGenerate ? (
                                <Button
                                    onClick={handleGenerateBGM}
                                    disabled={isGeneratingBGM}
                                    size="sm"
                                    variant="outline"
                                    className="h-8 px-3 text-xs gap-1.5"
                                    title={currentBgm.trackId ? "重新生成 BGM（将覆盖当前选择）" : "使用 AI 生成符合情绪的 BGM"}
                                >
                                    {isGeneratingBGM ? (
                                        <>
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                            生成中...
                                        </>
                                    ) : (
                                        <>
                                            <Sparkles className="h-3 w-3" />
                                            生成 BGM
                                        </>
                                    )}
                                </Button>
                            ) : (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled
                                    className="h-8 px-3 text-xs gap-1.5"
                                    title={!panelId || !projectId ? "需要 panelId 和 projectId" : action !== 'override' ? "请先选择'覆盖'" : ""}
                                >
                                    <Sparkles className="h-3 w-3" />
                                    生成 BGM
                                </Button>
                            )}
                        </div>
                        {canGenerate && !isGeneratingBGM && (
                            <p className="text-xs text-muted-foreground mt-1">
                                {!currentBgm.mood
                                    ? "💡 提示：建议先选择情绪类型，然后点击生成按钮创建 BGM"
                                    : currentBgm.trackId
                                        ? "💡 点击生成按钮可重新生成 BGM（将覆盖当前选择）"
                                        : "✨ 点击生成按钮创建符合此情绪的 BGM"}
                            </p>
                        )}
                        {!canGenerate && (
                            <p className="text-xs text-muted-foreground mt-1">
                                {action !== 'override' ? "💡 请先选择'覆盖'才能生成分镜专属 BGM" : "💡 需要 panelId 和 projectId 才能生成"}
                            </p>
                        )}
                        {generationError && (
                            <p className="text-xs text-red-500 mt-1" title={generationError}>
                                生成失败: {generationError}
                            </p>
                        )}
                    </div>

                    {/* Mood selection */}
                    <div>
                        <Label className="text-xs text-muted-foreground mb-2 block">情绪类型</Label>
                        <div className="flex flex-wrap gap-1.5">
                            {BGM_MOODS.map((mood) => (
                                <button
                                    key={mood.value}
                                    onClick={() => handleMoodChange(mood.value)}
                                    className={cn(
                                        "flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-all",
                                        currentBgm.mood === mood.value
                                            ? `${mood.color} text-white`
                                            : "bg-muted/50 hover:bg-muted"
                                    )}
                                >
                                    <span className={cn("h-1.5 w-1.5 rounded-full", mood.color)} />
                                    {mood.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* BPM Range */}
                    <div>
                        <Label className="text-xs text-muted-foreground mb-2 block">
                            BPM 区间: {currentBgm.bpmRange?.[0] || 60} - {currentBgm.bpmRange?.[1] || 80}
                        </Label>
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <Label className="text-xs text-muted-foreground">最小 BPM</Label>
                                <Input
                                    type="number"
                                    min="0"
                                    max="300"
                                    value={currentBgm.bpmRange?.[0] || 60}
                                    onChange={(e) => {
                                        const min = parseInt(e.target.value) || 60;
                                        const max = currentBgm.bpmRange?.[1] || 80;
                                        updateBgm({ bpmRange: [min, Math.max(min, max)] });
                                    }}
                                    className="h-8 text-xs"
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-muted-foreground">最大 BPM</Label>
                                <Input
                                    type="number"
                                    min="0"
                                    max="300"
                                    value={currentBgm.bpmRange?.[1] || 80}
                                    onChange={(e) => {
                                        const max = parseInt(e.target.value) || 80;
                                        const min = currentBgm.bpmRange?.[0] || 60;
                                        updateBgm({ bpmRange: [Math.min(min, max), max] });
                                    }}
                                    className="h-8 text-xs"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Entry and Climax Points */}
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <Label className="text-xs text-muted-foreground mb-2 block">进入点 (秒)</Label>
                            <Input
                                type="number"
                                step="0.1"
                                min="0"
                                max={videoDuration}
                                value={currentBgm.entryPoint || 0}
                                onChange={(e) =>
                                    updateBgm({
                                        entryPoint: Math.max(0, Math.min(videoDuration, parseFloat(e.target.value) || 0)),
                                    })
                                }
                                className="h-8 text-xs"
                            />
                        </div>
                        <div>
                            <Label className="text-xs text-muted-foreground mb-2 block">高潮点 (秒)</Label>
                            <Input
                                type="number"
                                step="0.1"
                                min="0"
                                max={videoDuration}
                                value={currentBgm.climaxPoint || videoDuration * 0.6}
                                onChange={(e) =>
                                    updateBgm({
                                        climaxPoint: Math.max(0, Math.min(videoDuration, parseFloat(e.target.value) || videoDuration * 0.6)),
                                    })
                                }
                                className="h-8 text-xs"
                            />
                        </div>
                    </div>

                    {/* Fade options */}
                    <div className="flex items-center gap-4">
                        <label className="flex items-center gap-2 text-xs">
                            <input
                                type="checkbox"
                                checked={currentBgm.fadeIn || false}
                                onChange={(e) => updateBgm({ fadeIn: e.target.checked })}
                                className="rounded"
                            />
                            <span>淡入</span>
                        </label>
                        <label className="flex items-center gap-2 text-xs">
                            <input
                                type="checkbox"
                                checked={currentBgm.fadeOut || false}
                                onChange={(e) => updateBgm({ fadeOut: e.target.checked })}
                                className="rounded"
                            />
                            <span>淡出</span>
                        </label>
                    </div>
                </>
            ) : null}
        </div>
    );
}

