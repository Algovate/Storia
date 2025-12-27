"use client";

import { Input, Label } from "@/components/ui";
import { Music } from "lucide-react";
import { cn } from "@/lib/utils";
import { BGMPlan } from "@/types/project";
import { getBPMRangeForMood, BGM_MOODS } from "@/lib/soundDesign";
import { BGM_LIBRARY } from "@/lib/musicLibrary";

interface BGMPlanEditorProps {
    bgm: BGMPlan | null | undefined;
    videoDuration: number;
    onChange: (bgm: BGMPlan | null) => void;
}

export function BGMPlanEditor({
    bgm,
    videoDuration,
    onChange,
}: BGMPlanEditorProps) {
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

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2">
                <Music className="h-4 w-4" />
                <label className="text-sm font-medium">BGM 规划</label>
            </div>

            {/* Action Selection */}
            <div className="flex gap-2 p-1 bg-muted rounded-lg">
                {[
                    { value: 'continue', label: '保持' },
                    { value: 'start', label: '开始/切换' },
                    { value: 'stop', label: '停止' },
                ].map((opt) => (
                    <button
                        key={opt.value}
                        onClick={() => updateBgm({ action: opt.value as 'start' | 'stop' | 'continue' })}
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

            {action === 'stop' ? (
                <div className="text-xs text-muted-foreground text-center py-4 bg-muted/20 rounded-lg">
                    在此处停止背景音乐
                </div>
            ) : action === 'continue' ? (
                <div className="text-xs text-muted-foreground text-center py-4 bg-muted/20 rounded-lg">
                    继续播放上一分镜的音乐
                </div>
            ) : (
                <>
                    {/* Track Selection */}
                    <div>
                        <Label className="text-xs text-muted-foreground mb-2 block">选择曲目</Label>
                        <select
                            value={currentBgm.trackId || ""}
                            onChange={(e) => updateBgm({ trackId: e.target.value })}
                            className="w-full h-8 text-xs bg-background border border-input rounded-md px-2"
                        >
                            <option value="">-- 自动匹配情绪 --</option>
                            {BGM_LIBRARY.map(track => (
                                <option key={track.id} value={track.id}>
                                    {track.name} ({track.mood})
                                </option>
                            ))}
                        </select>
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
            )}
        </div>
    );
}

