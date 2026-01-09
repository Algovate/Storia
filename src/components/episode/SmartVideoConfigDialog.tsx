"use client";

import { useState } from "react";
import { Button, Card, CardContent } from "@/components/ui";
import { CheckCircle2, XCircle, Loader2, Wand2, Filter } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import { getBgmMoodFromPanel } from "@/lib/audio/soundDesign";

import { ConfigSummaryBar } from "./smart-config/ConfigSummaryBar";
import { ConfigPanelCard } from "./smart-config/ConfigPanelCard";
import { AudioPlanSection } from "./smart-config/AudioPlanSection";
import { useSmartVideoConfig, type VideoDirectorConfig } from "@/hooks/useSmartVideoConfig";

// Re-export the type for backward compatibility
export type { VideoDirectorConfig } from "@/hooks/useSmartVideoConfig";

interface SmartVideoConfigDialogProps {
    isOpen: boolean;
    onClose: () => void;
    panels: Panel[];
    configs: VideoDirectorConfig[];
    onApply: (selectedPanelIds: Set<string>, options?: { bgm: boolean; sfx: boolean; speech: boolean }) => Promise<void>;
    isApplying?: boolean;
    targetDuration?: number | null;
    episodeId?: string;
    audioDirectorPlan?: AudioDirectorPlan | string | null;
}

export function SmartVideoConfigDialog({
    isOpen,
    onClose,
    panels,
    configs,
    onApply,
    isApplying = false,
    targetDuration = null,
    episodeId,
    audioDirectorPlan,
}: SmartVideoConfigDialogProps) {
    const {
        selectedPanelIds,
        filterMode,
        setFilterMode,
        isApplyingAudioPlan,
        isGeneratingAudioBgm,
        panelMap,
        audioSegments,
        stats,
        filteredConfigs,
        handleTogglePanel,
        handleSelectAll,
        handleSelectChanges,
        handleDeselectAll,
        handleApplyAudioPlan,
        handleGenerateAudioBgm,
    } = useSmartVideoConfig({
        panels,
        configs,
        audioDirectorPlan,
        episodeId,
    });

    // Checkbox state for auto-generation options
    const [autoGenSpeech, setAutoGenSpeech] = useState(true);
    const [autoGenBgm, setAutoGenBgm] = useState(true);
    const [autoGenSfx, setAutoGenSfx] = useState(true);

    if (!isOpen) return null;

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
                        currentTotalDuration={stats.currentTotalDuration}
                        recommendedTotalDuration={stats.recommendedTotalDuration}
                        targetDuration={targetDuration}
                    />

                    {/* Audio Plan Summary */}
                    <AudioPlanSection
                        audioSegments={audioSegments}
                        panelMap={panelMap}
                        isApplyingAudioPlan={isApplyingAudioPlan}
                        isGeneratingAudioBgm={isGeneratingAudioBgm}
                        onApplyAudioPlan={handleApplyAudioPlan}
                        onGenerateAudioBgm={handleGenerateAudioBgm}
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
                    <div className="flex items-center justify-between pt-4 border-t mt-4">
                        <div className="flex items-center gap-4">
                            {/* Checkbox for Auto-Generate Speech */}
                            <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer hover:text-foreground">
                                <input
                                    type="checkbox"
                                    className="rounded border-gray-300 text-primary focus:ring-primary"
                                    checked={autoGenSpeech}
                                    onChange={(e) => setAutoGenSpeech(e.target.checked)}
                                />
                                <span>自动生成配音</span>
                            </label>

                            {/* Checkbox for Auto-Generate BGM */}
                            <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer hover:text-foreground">
                                <input
                                    type="checkbox"
                                    className="rounded border-gray-300 text-primary focus:ring-primary"
                                    checked={autoGenBgm}
                                    onChange={(e) => setAutoGenBgm(e.target.checked)}
                                />
                                <span>自动生成配乐</span>
                            </label>

                            {/* Checkbox for Auto-Generate SFX */}
                            <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer hover:text-foreground">
                                <input
                                    type="checkbox"
                                    className="rounded border-gray-300 text-primary focus:ring-primary"
                                    checked={autoGenSfx}
                                    onChange={(e) => setAutoGenSfx(e.target.checked)}
                                />
                                <span>自动生成音效</span>
                            </label>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" onClick={onClose} disabled={isApplying}>
                                取消
                            </Button>
                            <Button
                                onClick={() => {
                                    onApply(selectedPanelIds, {
                                        bgm: autoGenBgm,
                                        sfx: autoGenSfx,
                                        speech: autoGenSpeech
                                    });
                                }}
                                disabled={isApplying || selectedPanelIds.size === 0}
                            >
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
                    </div>
                </CardContent>
            </Card>
        </div >
    );
}
