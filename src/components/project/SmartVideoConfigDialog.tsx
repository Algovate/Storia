"use client";

import { useState, useMemo } from "react";
import { Button, Card, CardContent } from "@/components/ui";
import { CheckCircle2, XCircle, Loader2, Wand2, Filter, Target } from "lucide-react";
import type { Panel, SoundDesignSpec } from "@/types/project";
import { getBgmMoodFromPanel } from "@/lib/soundDesign";

import { ConfigSummaryBar } from "./smart-config/ConfigSummaryBar";
import { ConfigPanelCard } from "./smart-config/ConfigPanelCard";

export interface VideoDirectorConfig {
    panelId: string;
    duration: number;
    cameraMotion: string;
    cameraAngle?: string | null;
    transitionType: string;
    rhythmTag?: string | null;
    timelineConfig?: {
        timelineStart?: number;
        subtitleInTime?: number;
        subtitleOutTime?: number;
    };
    voiceConfig?: {
        voiceId: string;
        timbre?: 'light' | 'thick';
        speed?: 'slow' | 'normal' | 'fast';
        emotionVariation?: boolean;
        speechHabits?: string;
    };
    narration?: {
        voiceConfig?: {
            voiceId: string;
            timbre?: 'light' | 'thick';
            speed?: 'slow' | 'normal' | 'fast';
            emotionVariation?: boolean;
            speechHabits?: string;
        };
        emotionOverride?: string;
        volume?: number;
    };
    volumeBalance?: {
        voiceVolume: number;
        bgmVolume: number;
        sfxVolume: number;
    };
    bgmMood: string;
    soundDesign?: SoundDesignSpec;
    bgmNarrationAdjustment?: {
        volumeReduction?: number;
        fadeOutBeforeNarration?: boolean;
        fadeInAfterNarration?: boolean;
    };
    useEndFrame?: boolean;
    reasoning: string;
}

interface SmartVideoConfigDialogProps {
    isOpen: boolean;
    onClose: () => void;
    panels: Panel[];
    configs: VideoDirectorConfig[];
    onApply: (selectedPanelIds: Set<string>) => Promise<void>;
    isApplying?: boolean;
    targetDuration?: number | null;
}

export function SmartVideoConfigDialog({
    isOpen,
    onClose,
    panels,
    configs,
    onApply,
    isApplying = false,
    targetDuration = null,
}: SmartVideoConfigDialogProps) {
    const [selectedPanelIds, setSelectedPanelIds] = useState<Set<string>>(
        new Set(configs.map(c => c.panelId))
    );
    const [filterMode, setFilterMode] = useState<"all" | "changes" | "endFrame">("all");

    const panelMap = useMemo(() => new Map(panels.map(p => [p.id, p])), [panels]);

    // Calculate statistics
    const stats = useMemo(() => {
        let changedCount = 0;
        let endFrameCount = 0;
        const changedIds = new Set<string>();
        const endFrameIds = new Set<string>();
        let currentTotalDuration = 0;
        let recommendedTotalDuration = 0;


        configs.forEach(config => {
            const panel = panelMap.get(config.panelId);
            if (!panel) return;

            const currentBgmMood = getBgmMoodFromPanel(panel);
            const configBgmMood = config.soundDesign?.bgm?.mood || config.bgmMood;
            const currentConfig = {
                duration: panel.videoDuration || 5,
                cameraMotion: panel.cameraMotion || "static",
                transitionType: panel.transitionType || "cut",
            };
            currentTotalDuration += currentConfig.duration;
            recommendedTotalDuration += config.duration;

            const hasChanges = Math.abs(currentConfig.duration - config.duration) > 0.5 ||
                currentConfig.cameraMotion !== config.cameraMotion ||
                currentConfig.transitionType !== config.transitionType ||
                currentBgmMood !== configBgmMood;

            if (hasChanges) {
                changedCount++;
                changedIds.add(config.panelId);
            }

            if (config.useEndFrame) {
                endFrameCount++;
                endFrameIds.add(config.panelId);
            }
        });

        return { changedCount, endFrameCount, changedIds, endFrameIds, currentTotalDuration, recommendedTotalDuration };
    }, [configs, panelMap]);

    // Filter configs based on mode
    const filteredConfigs = useMemo(() => {
        if (filterMode === "changes") {
            return configs.filter(c => stats.changedIds.has(c.panelId));
        }
        if (filterMode === "endFrame") {
            return configs.filter(c => stats.endFrameIds.has(c.panelId));
        }
        return configs;
    }, [configs, filterMode, stats]);

    // Early return must be after all hooks
    if (!isOpen) return null;

    const handleTogglePanel = (panelId: string) => {
        setSelectedPanelIds(prev => {
            const next = new Set(prev);
            if (next.has(panelId)) {
                next.delete(panelId);
            } else {
                next.add(panelId);
            }
            return next;
        });
    };

    const handleSelectAll = () => setSelectedPanelIds(new Set(configs.map(c => c.panelId)));
    const handleSelectChanges = () => setSelectedPanelIds(new Set(stats.changedIds));
    const handleSelectEndFrame = () => setSelectedPanelIds(new Set(stats.endFrameIds));
    const handleDeselectAll = () => setSelectedPanelIds(new Set());

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <Card className="w-full max-w-3xl max-h-[85vh] flex flex-col m-4">
                <CardContent className="p-5 flex flex-col flex-1 overflow-hidden">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <Wand2 className="h-5 w-5 text-primary" />
                            <h2 className="text-lg font-semibold">智能导演分析结果</h2>
                        </div>
                        <Button variant="ghost" size="icon" onClick={onClose} disabled={isApplying}>
                            <XCircle className="h-4 w-4" />
                        </Button>
                    </div>

                    {/* Summary Bar */}
                    <ConfigSummaryBar
                        totalCount={configs.length}
                        changedCount={stats.changedCount}
                        endFrameRecommendedCount={stats.endFrameCount}
                        currentTotalDuration={stats.currentTotalDuration}
                        recommendedTotalDuration={stats.recommendedTotalDuration}
                        targetDuration={targetDuration}
                    />

                    {/* Filter & Selection Controls */}
                    <div className="flex items-center gap-2 my-4 flex-wrap">
                        <div className="flex gap-1 border rounded-lg p-1">
                            <Button
                                variant={filterMode === "all" ? "default" : "ghost"}
                                size="sm"
                                onClick={() => setFilterMode("all")}
                                className="h-7 text-xs"
                            >
                                全部
                            </Button>
                            <Button
                                variant={filterMode === "changes" ? "default" : "ghost"}
                                size="sm"
                                onClick={() => setFilterMode("changes")}
                                className="h-7 text-xs gap-1"
                                disabled={stats.changedCount === 0}
                            >
                                <Filter className="h-3 w-3" />
                                变更 ({stats.changedCount})
                            </Button>
                            <Button
                                variant={filterMode === "endFrame" ? "default" : "ghost"}
                                size="sm"
                                onClick={() => setFilterMode("endFrame")}
                                className="h-7 text-xs gap-1"
                                disabled={stats.endFrameCount === 0}
                            >
                                <Target className="h-3 w-3" />
                                结束帧 ({stats.endFrameCount})
                            </Button>
                        </div>

                        <div className="flex-1" />

                        <div className="flex gap-1">
                            <Button variant="outline" size="sm" onClick={handleSelectAll} className="h-7 text-xs">
                                全选
                            </Button>
                            {stats.changedCount > 0 && (
                                <Button variant="outline" size="sm" onClick={handleSelectChanges} className="h-7 text-xs">
                                    选变更
                                </Button>
                            )}
                            {stats.endFrameCount > 0 && (
                                <Button variant="outline" size="sm" onClick={handleSelectEndFrame} className="h-7 text-xs">
                                    选结束帧
                                </Button>
                            )}
                            <Button variant="outline" size="sm" onClick={handleDeselectAll} className="h-7 text-xs">
                                清空
                            </Button>
                        </div>

                        <span className="text-xs text-muted-foreground">
                            {selectedPanelIds.size}/{configs.length}
                        </span>
                    </div>

                    {/* Panel List */}
                    <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                        {filteredConfigs.length === 0 ? (
                            <div className="text-center text-muted-foreground py-8">
                                没有符合条件的分镜
                            </div>
                        ) : (
                            filteredConfigs.map((config) => {
                                const panel = panelMap.get(config.panelId);
                                if (!panel) return null;

                                const currentBgmMood = getBgmMoodFromPanel(panel);
                                const hasChanges = stats.changedIds.has(config.panelId);

                                return (
                                    <ConfigPanelCard
                                        key={config.panelId}
                                        panel={panel}
                                        config={{
                                            duration: config.duration,
                                            cameraMotion: config.cameraMotion,
                                            transitionType: config.transitionType,
                                            bgmMood: config.soundDesign?.bgm?.mood || config.bgmMood,
                                            useEndFrame: config.useEndFrame,
                                            reasoning: config.reasoning,
                                        }}
                                        currentBgmMood={currentBgmMood}
                                        isSelected={selectedPanelIds.has(config.panelId)}
                                        hasChanges={hasChanges}
                                        onToggle={() => handleTogglePanel(config.panelId)}
                                    />
                                );
                            })
                        )}
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-end gap-2 pt-4 border-t mt-4">
                        <Button variant="outline" onClick={onClose} disabled={isApplying}>
                            取消
                        </Button>
                        <Button onClick={() => onApply(selectedPanelIds)} disabled={isApplying || selectedPanelIds.size === 0}>
                            {isApplying ? (
                                <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    应用中...
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 className="h-4 w-4 mr-2" />
                                    应用选中 ({selectedPanelIds.size})
                                </>
                            )}
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
