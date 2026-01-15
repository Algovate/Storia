import { useState, useEffect } from "react";
import { ChevronDown, ChevronRight, Sparkles, Save, RefreshCw, CheckCircle2, Clock, Camera, Mic, FileText, AlertTriangle } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { ShotTimelinePlan, ShotTimelinePhase } from "@/types/keyframes";

interface ShotTimelineSectionProps {
    panel: Panel;
    onPreviewImageChange?: (url: string | null) => void;
    onGenerateShotTimelinePlan?: (options?: { saveToPanel?: boolean }) => Promise<{ plan: ShotTimelinePlan; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean }>;
    onGenerateShotTimelineGrid?: (options?: { saveToPanel?: boolean }) => Promise<{ plan: ShotTimelinePlan; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean }>;
    isGeneratingShotTimelinePlan?: boolean;
    isGeneratingShotTimelineGrid?: boolean;
    shotTimelinePlan?: ShotTimelinePlan | null;
    shotTimelineGridImage?: string | null;
}

export function ShotTimelineSection({
    panel,
    onPreviewImageChange,
    onGenerateShotTimelinePlan,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelinePlan = false,
    isGeneratingShotTimelineGrid = false,
    shotTimelinePlan,
    shotTimelineGridImage,
}: ShotTimelineSectionProps) {
    const [isExpanded, setIsExpanded] = useState(true);
    const [showShotTimeline, setShowShotTimeline] = useState(false);
    const [localShotTimelinePlan, setLocalShotTimelinePlan] = useState<ShotTimelinePlan | null>(shotTimelinePlan || null);
    const [localShotTimelineGridImage, setLocalShotTimelineGridImage] = useState<string | null>(shotTimelineGridImage || null);

    // Check if panel has saved shot timeline
    const hasSavedShotTimeline = !!(panel.shotTimeline || panel.shotTimelineGridImageUrl);
    const hasPlan = !!(localShotTimelinePlan || panel.shotTimelinePlanJson);

    // Load saved data when panel changes
    useEffect(() => {
        if (panel.shotTimelineGridImageUrl) {
            // Always sync with panel's saved data if it exists
            if (panel.shotTimelineGridImageUrl !== localShotTimelineGridImage) {
                setLocalShotTimelineGridImage(panel.shotTimelineGridImageUrl);
            }
            setShowShotTimeline(true);
        }

        // Load saved plan JSON if available (and not already loaded from props)
        if (panel.shotTimelinePlanJson && !localShotTimelinePlan && !shotTimelinePlan) {
            try {
                const parsedPlan = JSON.parse(panel.shotTimelinePlanJson) as ShotTimelinePlan;
                setLocalShotTimelinePlan(parsedPlan);
                setShowShotTimeline(true);
            } catch (error) {
                console.error("[ShotTimelineSection] Failed to parse saved plan JSON:", error);
            }
        }
    }, [panel.shotTimelineGridImageUrl, panel.shotTimelinePlanJson, localShotTimelineGridImage, localShotTimelinePlan]);

    // Update local state when props change (from generation)
    useEffect(() => {
        if (shotTimelinePlan) {
            setLocalShotTimelinePlan(shotTimelinePlan);
        }
        if (shotTimelineGridImage) {
            setLocalShotTimelineGridImage(shotTimelineGridImage);
        }
    }, [shotTimelinePlan, shotTimelineGridImage]);

    // Auto-show if there's saved or generated data
    useEffect(() => {
        if (hasSavedShotTimeline || localShotTimelinePlan || localShotTimelineGridImage) {
            setShowShotTimeline(true);
        }
    }, [hasSavedShotTimeline, localShotTimelinePlan, localShotTimelineGridImage]);

    // Helpers for timestamp display
    const formatDate = (date: Date | string | null | undefined) => {
        if (!date) return "无记录";
        return new Date(date).toLocaleString('zh-CN', {
            month: 'numeric',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const planUpdatedAt = panel.shotTimelineUpdatedAt;
    const gridUpdatedAt = panel.shotTimelineGridUpdatedAt;

    const isGridOutdated = planUpdatedAt && gridUpdatedAt && new Date(gridUpdatedAt) < new Date(planUpdatedAt); // Grid is older than Plan
    const isConsistent = planUpdatedAt && gridUpdatedAt && !isGridOutdated;

    return (
        <div className="space-y-2">
            <div
                className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-2.5 py-1.5"
            >
                <div
                    className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground/90 cursor-pointer select-none flex-1"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    <div className="h-3 w-0.5 rounded-full bg-amber-500" />
                    {isExpanded ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                    Shot Timeline
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2">
                    {hasSavedShotTimeline && (
                        <span className="text-[10px] text-muted-foreground bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            已保存
                        </span>
                    )}
                    {onGenerateShotTimelinePlan && (
                        <button
                            onClick={async (e) => {
                                e.stopPropagation();
                                try {
                                    const result = await onGenerateShotTimelinePlan({ saveToPanel: true });
                                    if (result) {
                                        setLocalShotTimelinePlan(result.plan);
                                        setShowShotTimeline(true);
                                    }
                                } catch (error) {
                                    // Error handled by hook
                                }
                            }}
                            disabled={isGeneratingShotTimelinePlan || !panel.imageUrl}
                            className="h-7 px-2 shrink-0 rounded-md border border-border/50 bg-background flex items-center justify-center gap-1 text-[10px] font-medium text-muted-foreground hover:text-primary hover:border-primary/50 hover:bg-primary/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            title="生成并保存 Shot Timeline（文本与 Phase 列表）"
                        >
                            <Sparkles className="h-3 w-3" />
                            {isGeneratingShotTimelinePlan ? "生成中..." : hasSavedShotTimeline ? "重新生成 Shot Timeline" : "生成 Shot Timeline"}
                        </button>
                    )}
                    {onGenerateShotTimelineGrid && (
                        <button
                            onClick={async (e) => {
                                e.stopPropagation();
                                try {
                                    const result = await onGenerateShotTimelineGrid({ saveToPanel: true });
                                    if (result) {
                                        if (result.gridImage?.imageData) {
                                            setLocalShotTimelineGridImage(result.gridImage.imageData);
                                        } else if (result.gridImageUrl) {
                                            setLocalShotTimelineGridImage(result.gridImageUrl);
                                        }
                                        setShowShotTimeline(true);
                                    }
                                } catch (error) {
                                    // Error handled by hook
                                }
                            }}
                            disabled={isGeneratingShotTimelineGrid || !panel.imageUrl || !hasPlan}
                            className="h-7 px-2 shrink-0 rounded-md border border-border/50 bg-background flex items-center justify-center gap-1 text-[10px] font-medium text-muted-foreground hover:text-primary hover:border-primary/50 hover:bg-primary/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            title={hasPlan ? "生成并保存 Grid 拼图（依赖已有 Shot Timeline）" : "请先生成 Shot Timeline"}
                        >
                            <RefreshCw className="h-3 w-3" />
                            {isGeneratingShotTimelineGrid ? "Grid 生成中..." : "生成 / 重新生成 Grid 图"}
                        </button>
                    )}
                </div>
            </div>

            {isExpanded && (
                <div className="space-y-3 p-2.5 rounded-md border border-border/60 bg-muted/10 animate-in fade-in slide-in-from-top-2 duration-200">
                    {/* Shot Timeline Preview */}
                    {(showShotTimeline || hasSavedShotTimeline) && (localShotTimelinePlan || localShotTimelineGridImage || panel.shotTimelineGridImageUrl) && (
                        <div className="space-y-2 p-3 rounded-md border border-primary/20 bg-primary/5">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <h4 className="text-sm font-semibold text-foreground">Shot Timeline</h4>
                                    {hasSavedShotTimeline && (
                                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded flex items-center gap-1">
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            已保存
                                        </span>
                                    )}
                                    {!hasSavedShotTimeline && (localShotTimelinePlan || localShotTimelineGridImage) && (
                                        <span className="text-[10px] text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded">
                                            未保存
                                        </span>
                                    )}
                                </div>
                                <button
                                    onClick={() => setShowShotTimeline(false)}
                                    className="text-xs text-muted-foreground hover:text-foreground"
                                >
                                    隐藏
                                </button>
                            </div>
                            {/* Phase List - Show before grid image */}
                            {localShotTimelinePlan && (
                                <div className="space-y-3">
                                    <div className="space-y-1 text-xs text-muted-foreground">
                                        <div className="flex items-center gap-3">
                                            <p className="font-medium text-foreground">Phase 数量: {localShotTimelinePlan.phaseCount}</p>
                                            {planUpdatedAt && <span className="text-[10px] opacity-70">更新于: {formatDate(planUpdatedAt)}</span>}
                                        </div>
                                        {localShotTimelinePlan.reasoning && (
                                            <p className="italic text-[11px]">{localShotTimelinePlan.reasoning}</p>
                                        )}
                                    </div>

                                    {/* Phase List */}
                                    {localShotTimelinePlan.phases && localShotTimelinePlan.phases.length > 0 && (
                                        <div className="space-y-2 mt-3">
                                            <div className="text-xs font-semibold text-foreground/90 flex items-center gap-1.5">
                                                <div className="h-3 w-0.5 rounded-full bg-primary/50" />
                                                Phase 列表
                                            </div>
                                            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                                                {localShotTimelinePlan.phases.map((phase, index) => (
                                                    <PhaseCard key={index} phase={phase} index={index} />
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Grid Image */}
                            {(localShotTimelineGridImage || panel.shotTimelineGridImageUrl) && (
                                <div className="mt-2">
                                    <img
                                        src={localShotTimelineGridImage || panel.shotTimelineGridImageUrl || undefined}
                                        alt="Shot Timeline Grid"
                                        className="w-full rounded-md border border-border/60 cursor-pointer hover:opacity-90 transition-opacity"
                                        onClick={() => onPreviewImageChange?.(localShotTimelineGridImage || panel.shotTimelineGridImageUrl || null)}
                                    />
                                    <div className="flex items-center justify-between mt-1">
                                        <p className="text-xs text-muted-foreground">点击查看大图</p>
                                        {gridUpdatedAt && (
                                            <div className="text-[10px] flex items-center gap-2">
                                                <span className="text-muted-foreground opacity-70">更新于: {formatDate(gridUpdatedAt)}</span>
                                                {isGridOutdated && (
                                                    <span className="text-amber-500 font-medium flex items-center gap-0.5" title="Grid 图生成于 Timeline 计划之前，可能已过期">
                                                        <AlertTriangle className="h-3 w-3" />
                                                        已过期
                                                    </span>
                                                )}
                                                {isConsistent && (
                                                    <span className="text-emerald-500 font-medium flex items-center gap-0.5">
                                                        <CheckCircle2 className="h-3 w-3" />
                                                        一致
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                            {/* Action Buttons */}
                            <div className="flex items-center gap-2 pt-2 border-t border-border/40">
                                {onGenerateShotTimelinePlan && (
                                    <button
                                        onClick={async (e) => {
                                            e.stopPropagation();
                                            try {
                                                const result = await onGenerateShotTimelinePlan({ saveToPanel: false });
                                                if (result) {
                                                    setLocalShotTimelinePlan(result.plan);
                                                    setShowShotTimeline(true);
                                                }
                                            } catch (error) {
                                                // Error handled by hook
                                            }
                                        }}
                                        disabled={isGeneratingShotTimelinePlan}
                                        className="flex-1 h-7 px-2 rounded-md border border-primary/50 bg-primary/10 text-primary hover:bg-primary/20 flex items-center justify-center gap-1.5 text-[10px] font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <Save className="h-3 w-3" />
                                        仅重新生成 Shot Timeline
                                    </button>
                                )}
                                {onGenerateShotTimelineGrid && (
                                    <button
                                        onClick={async (e) => {
                                            e.stopPropagation();
                                            try {
                                                const result = await onGenerateShotTimelineGrid({ saveToPanel: false });
                                                if (result) {
                                                    if (result.gridImage?.imageData) {
                                                        setLocalShotTimelineGridImage(result.gridImage.imageData);
                                                    } else if (result.gridImageUrl) {
                                                        setLocalShotTimelineGridImage(result.gridImageUrl);
                                                    }
                                                    setShowShotTimeline(true);
                                                }
                                            } catch (error) {
                                                // Error handled by hook
                                            }
                                        }}
                                        disabled={isGeneratingShotTimelineGrid || !panel.imageUrl || !hasPlan}
                                        className="flex-1 h-7 px-2 rounded-md border border-border/50 bg-background hover:bg-muted flex items-center justify-center gap-1.5 text-[10px] font-medium text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <RefreshCw className="h-3 w-3" />
                                        仅重新生成 Grid 图
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Empty State */}
                    {!showShotTimeline && !hasSavedShotTimeline && !localShotTimelinePlan && !localShotTimelineGridImage && (
                        <div className="text-center py-6 text-xs text-muted-foreground">
                            <p>点击上方"生成"按钮开始生成 Shot Timeline</p>
                            <p className="mt-1 text-[10px] opacity-75">需要先有起始帧图片</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

/**
 * Phase Card Component - Displays individual Phase details
 */
function PhaseCard({ phase, index }: { phase: ShotTimelinePhase; index: number }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const duration = phase.endTime - phase.startTime;

    return (
        <div className="rounded-md border border-border/60 bg-background/50 overflow-hidden">
            {/* Phase Header */}
            <div
                className="flex items-center justify-between p-2.5 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 shrink-0">
                        <div className="h-4 w-4 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center text-[10px] font-semibold text-primary">
                            {index + 1}
                        </div>
                        <div className="h-3 w-0.5 rounded-full bg-primary/40" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold text-foreground truncate">{phase.label}</span>
                            <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded flex items-center gap-1 shrink-0">
                                <Clock className="h-2.5 w-2.5" />
                                {phase.startTime.toFixed(1)}s - {phase.endTime.toFixed(1)}s ({duration.toFixed(1)}s)
                            </span>
                        </div>
                        {!isExpanded && phase.sceneDescription && (
                            <p className="text-[10px] text-muted-foreground mt-1 line-clamp-1">{phase.sceneDescription}</p>
                        )}
                    </div>
                </div>
                <ChevronDown
                    className={`h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                />
            </div>

            {/* Phase Details (Expanded) */}
            {isExpanded && (
                <div className="px-2.5 pb-2.5 space-y-2 border-t border-border/40 pt-2.5">
                    {/* Scene Description */}
                    {phase.sceneDescription && (
                        <div className="space-y-1">
                            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">画面描述</div>
                            <p className="text-xs text-foreground leading-relaxed">{phase.sceneDescription}</p>
                        </div>
                    )}

                    {/* Action */}
                    {phase.action && (
                        <div className="space-y-1">
                            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">动作</div>
                            <p className="text-xs text-foreground leading-relaxed">{phase.action}</p>
                        </div>
                    )}

                    {/* Camera Info */}
                    {phase.cameraInfo && (
                        <div className="space-y-1">
                            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                                <Camera className="h-2.5 w-2.5" />
                                镜头参数
                            </div>
                            <p className="text-xs text-foreground">{phase.cameraInfo}</p>
                        </div>
                    )}

                    {/* Dialogue */}
                    {phase.dialogue && (
                        <div className="space-y-1">
                            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                                <Mic className="h-2.5 w-2.5" />
                                对白
                            </div>
                            <p className="text-xs text-foreground italic bg-primary/5 border border-primary/10 rounded px-2 py-1.5">
                                {phase.dialogue}
                            </p>
                        </div>
                    )}

                    {/* Narration */}
                    {phase.narration && (
                        <div className="space-y-1">
                            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                                <FileText className="h-2.5 w-2.5" />
                                旁白
                            </div>
                            <p className="text-xs text-foreground italic bg-muted/50 border border-border/40 rounded px-2 py-1.5">
                                {phase.narration}
                            </p>
                        </div>
                    )}

                    {/* Description (if different from sceneDescription/action) */}
                    {phase.description &&
                        phase.description !== phase.sceneDescription &&
                        phase.description !== phase.action && (
                            <div className="space-y-1">
                                <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">综合描述</div>
                                <p className="text-xs text-foreground leading-relaxed">{phase.description}</p>
                            </div>
                        )}

                    {/* Purpose */}
                    {phase.purpose && (
                        <div className="space-y-1 pt-1 border-t border-border/30">
                            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">目的</div>
                            <p className="text-xs text-muted-foreground">{phase.purpose}</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
