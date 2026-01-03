"use client";

import { Button } from "@/components/ui";
import { Wand2, Loader2 } from "lucide-react";
import type { Panel } from "@/types/project";
import type { AudioDirectorSegment } from "@/types/audioDirectorPlan";

interface AudioPlanSectionProps {
    audioSegments: AudioDirectorSegment[];
    panelMap: Map<string, Panel>;
    isApplyingAudioPlan: boolean;
    isGeneratingAudioBgm: boolean;
    onApplyAudioPlan: () => void;
    onGenerateAudioBgm: () => void;
}

export function AudioPlanSection({
    audioSegments,
    panelMap,
    isApplyingAudioPlan,
    isGeneratingAudioBgm,
    onApplyAudioPlan,
    onGenerateAudioBgm,
}: AudioPlanSectionProps) {
    return (
        <div className="mt-3 border rounded-lg p-3 bg-muted/10">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Wand2 className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium">音频计划</span>
                </div>
                <span className="text-xs text-muted-foreground">
                    {audioSegments.length ? `${audioSegments.length} 段` : "未生成"}
                </span>
            </div>

            {audioSegments.length ? (
                <>
                    <div className="mt-2 space-y-1">
                        {audioSegments.slice(0, 3).map(segment => {
                            const startOrder = panelMap.get(segment.startPanelId)?.order;
                            const endOrder = panelMap.get(segment.endPanelId)?.order;
                            const rangeLabel = Number.isFinite(startOrder) && Number.isFinite(endOrder)
                                ? `#${startOrder} - #${endOrder}`
                                : "分镜范围未知";
                            return (
                                <div key={segment.segmentId} className="flex items-center justify-between text-xs bg-background/70 px-2 py-1 rounded-md">
                                    <span className="text-muted-foreground">{rangeLabel}</span>
                                    <span>{segment.mood}</span>
                                    <span className="text-muted-foreground">{segment.bpmRange?.[0]}-{segment.bpmRange?.[1]} BPM</span>
                                </div>
                            );
                        })}
                        {audioSegments.length > 3 && (
                            <div className="text-[11px] text-muted-foreground">… 其余 {audioSegments.length - 3} 段</div>
                        )}
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={onApplyAudioPlan}
                            disabled={isApplyingAudioPlan}
                        >
                            {isApplyingAudioPlan && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
                            重新应用音频计划
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={onGenerateAudioBgm}
                            disabled={isGeneratingAudioBgm}
                        >
                            {isGeneratingAudioBgm && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
                            生成分段 BGM
                        </Button>
                    </div>
                </>
            ) : (
                <div className="text-xs text-muted-foreground mt-2">
                    先运行"智能导演 · 仅音频"生成分段计划
                </div>
            )}
        </div>
    );
}
