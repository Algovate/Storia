"use client";

import { Button } from "@/components/ui";
import { Loader2, Music } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { AudioDirectorSegment } from "@/types/audioDirectorPlan";
import { parseSoundDesignSpec } from "@/lib/audio/sfxUtils";
import { useBGMPreview } from "./hooks/useBGMPreview";
import { BGMPreviewButton } from "./components/BGMPreviewButton";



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
    const { playingSegmentId, loadingSegmentId, handlePreview } = useBGMPreview();

    return (
        <div className="mt-3 border rounded-lg p-3 bg-muted/10">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Music className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium">音频计划</span>
                </div>
                <span className="text-xs text-muted-foreground">
                    {audioSegments.length ? `${audioSegments.length} 段` : "未生成"}
                </span>
            </div>

            {audioSegments.length ? (
                <>
                    <div className="mt-2 space-y-1">
                        {audioSegments.slice(0, 5).map(segment => {
                            const startPanel = panelMap.get(segment.startPanelId);
                            const startOrder = startPanel?.order;
                            const endOrder = panelMap.get(segment.endPanelId)?.order;
                            const rangeLabel = Number.isFinite(startOrder) && Number.isFinite(endOrder)
                                ? `#${startOrder! + 1} - #${endOrder! + 1}`
                                : "分镜范围未知";

                            const rawSpec = startPanel?.soundDesignSpec;
                            const spec = typeof rawSpec === 'string' ? parseSoundDesignSpec(rawSpec) : rawSpec;
                            const hasGeneratedTrack = !!spec?.bgm?.trackId;

                            const isPlaying = playingSegmentId === segment.segmentId;
                            const isLoading = loadingSegmentId === segment.segmentId;

                            // Determine button tooltip based on availability
                            let buttonTooltip = "BGM 文件不可用";
                            if (hasGeneratedTrack) {
                                buttonTooltip = "播放已生成 BGM";
                            } else {
                                // Note: Sample files may not exist, disable for now
                                buttonTooltip = "BGM 未生成（点击\"生成分段 BGM\"）";
                            }

                            return (
                                <div key={segment.segmentId} className="flex items-center justify-between text-xs bg-background/70 px-2 py-1.5 rounded-md group hover:bg-background transition-colors">
                                    <div className="flex items-center gap-2">
                                        <span className="text-muted-foreground min-w-[60px]">{rangeLabel}</span>
                                        <span className="font-medium text-foreground/80">{segment.mood}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="flex items-center gap-1.5 w-24">
                                            {/* Energy Bar visualization */}
                                            <div className="h-1.5 flex-1 bg-muted rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-purple-500 rounded-full"
                                                    style={{ width: `${(segment.energy || 0.5) * 100}%` }}
                                                />
                                            </div>
                                            <span className="text-[10px] text-muted-foreground tabular-nums opacity-0 group-hover:opacity-100 transition-opacity">
                                                {segment.bpmRange?.[0]}-{segment.bpmRange?.[1]} BPM
                                            </span>
                                        </div>

                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className={`h-5 w-5 ml-1 ${isPlaying ? 'text-primary bg-primary/10' : 'hover:text-primary hover:bg-primary/10'} ${!hasGeneratedTrack ? 'opacity-40 cursor-not-allowed' : ''}`}
                                            onClick={() => hasGeneratedTrack && handlePreview(segment)}
                                            disabled={isLoading || !hasGeneratedTrack}
                                            title={buttonTooltip}
                                        >
                                            {isLoading ? (
                                                <Loader2 className="h-3 w-3 animate-spin" />
                                            ) : isPlaying ? (
                                                <Square className="h-3 w-3 fill-current" />
                                            ) : (
                                                <Play className="h-3 w-3 fill-current" />
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                        {audioSegments.length > 5 && (
                            <div className="text-[11px] text-muted-foreground pl-2">… 其余 {audioSegments.length - 5} 段</div>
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
