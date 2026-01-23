import { useState, useEffect, useMemo } from "react";
import { ChevronDown, ChevronRight, Sparkles, RefreshCw, CheckCircle2, Clock, Camera, Mic, AlertTriangle, Clapperboard, Maximize2 } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { ShotTimelinePlan, ShotTimelinePhase } from "@/types/keyframes";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";
import { cn } from "@/lib/infra/utils";

interface ShotTimelineSectionProps {
    panel: Panel;
    videoModel?: string | null;
    modelCapabilities?: VideoModelCapabilities | null;
    onPreviewImageChange?: (url: string | null) => void;
    onGenerateShotTimelineGrid?: (options?: { saveToPanel?: boolean; regeneratePlan?: boolean }) => Promise<{ plan: ShotTimelinePlan; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean }>;
    isGeneratingShotTimelineGrid?: boolean;
    shotTimelinePlan?: ShotTimelinePlan | null;
    shotTimelineGridImage?: string | null;
}

export function ShotTimelineSection({
    panel,
    videoModel,
    modelCapabilities,
    onPreviewImageChange,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelineGrid = false,
    shotTimelinePlan,
    shotTimelineGridImage,
}: ShotTimelineSectionProps) {
    // Determine if Grid image features should be available
    // Grid requires: supportsMultiShotNarrative && multiShotNarrativeType === 'text+image' && supportsReferenceImage
    const canGenerateGrid = useMemo(() => {
        if (!modelCapabilities) return false;
        const supportsMultiShot = modelCapabilities.supportsMultiShotNarrative ?? false;
        const multiShotType = modelCapabilities.multiShotNarrativeType;
        const supportsRefImage = modelCapabilities.supportsReferenceImage ?? false;
        
        // Grid requires text+image type AND reference image support
        return supportsMultiShot && multiShotType === 'text+image' && supportsRefImage;
    }, [modelCapabilities]);

    const [localShotTimelinePlan, setLocalShotTimelinePlan] = useState<ShotTimelinePlan | null>(shotTimelinePlan || null);
    const [localShotTimelineGridImage, setLocalShotTimelineGridImage] = useState<string | null>(shotTimelineGridImage || null);

    // Load saved data when panel changes
    useEffect(() => {
        // Sync grid image from panel
        if (panel.shotTimelineGridImageUrl) {
            if (panel.shotTimelineGridImageUrl !== localShotTimelineGridImage) {
                setLocalShotTimelineGridImage(panel.shotTimelineGridImageUrl);
            }
        } else {
            // Clear grid image when switching to a panel without one
            if (localShotTimelineGridImage !== null) {
                setLocalShotTimelineGridImage(null);
            }
        }

        // Sync plan from panel
        if (panel.shotTimelinePlanJson && !localShotTimelinePlan && !shotTimelinePlan) {
            try {
                const parsedPlan = JSON.parse(panel.shotTimelinePlanJson) as ShotTimelinePlan;
                setLocalShotTimelinePlan(parsedPlan);
            } catch (error) {
                console.error("[ShotTimelineSection] Failed to parse saved plan JSON:", error);
            }
        } else if (!panel.shotTimelinePlanJson && !panel.shotTimeline) {
            // Clear plan when switching to a panel without saved timeline data
            if (localShotTimelinePlan !== null && !shotTimelinePlan) {
                setLocalShotTimelinePlan(null);
            }
        }
    }, [panel.shotTimelineGridImageUrl, panel.shotTimelinePlanJson, panel.shotTimeline, localShotTimelineGridImage, localShotTimelinePlan, shotTimelinePlan]);

    // Update local state when props change
    useEffect(() => {
        if (shotTimelinePlan) setLocalShotTimelinePlan(shotTimelinePlan);
        if (shotTimelineGridImage) setLocalShotTimelineGridImage(shotTimelineGridImage);
    }, [shotTimelinePlan, shotTimelineGridImage]);

    // Derived states
    const activePlan = localShotTimelinePlan;
    const activeGridImage = localShotTimelineGridImage || panel.shotTimelineGridImageUrl;
    
    // Check if section has content
    const hasContent = useMemo(() => {
        return !!(activePlan || activeGridImage);
    }, [activePlan, activeGridImage]);

    // Auto-collapse if no content, otherwise expand
    const [isExpanded, setIsExpanded] = useState(hasContent);
    
    useEffect(() => {
        if (!hasContent) {
            setIsExpanded(false);
        } else {
            // Auto-expand when content becomes available
            setIsExpanded(true);
        }
    }, [hasContent]);

    // Derived states (re-computed after state updates)
    const planUpdatedAt = panel.shotTimelineUpdatedAt;
    const gridUpdatedAt = panel.shotTimelineGridUpdatedAt;
    const isGridOutdated = planUpdatedAt && gridUpdatedAt && new Date(gridUpdatedAt) < new Date(planUpdatedAt);

    // Empty state check
    const isEmpty = !activePlan && !activeGridImage;

    return (
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm overflow-hidden">
            {/* Header */}
            <div
                className="flex items-center justify-between px-3 py-1.5 bg-muted/30 cursor-pointer select-none border-b border-border/40 hover:bg-muted/50 transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-center gap-1.5">
                    {isExpanded ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                    <span className="text-xs font-semibold">多镜头叙事</span>
                    {activePlan && (
                        <span className="text-[9px] bg-primary/10 text-primary px-1 py-0.5 rounded-full font-medium">
                            {activePlan.phases?.length || 0} 镜头
                        </span>
                    )}
                    {activePlan && !canGenerateGrid && (
                        <span className="text-[9px] text-muted-foreground/70">
                            计划已生成
                        </span>
                    )}
                </div>

                {/* Header Actions (Only show generate if expanded to avoid clutter, or always show if empty?) */}
                {/* Actually, let's keep header clean and put main actions inside or only show a mini status if collapsed */}
            </div>

            {isExpanded && (
                <div className="px-3 pb-3 pt-2 space-y-2.5 bg-background">
                    {/* Toolbar / Status Area */}
                    {!isEmpty && canGenerateGrid && (
                        <div className="flex items-center justify-between text-[10px]">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                {isGridOutdated ? (
                                    <span className="flex items-center gap-1 text-amber-500" title="Grid 图需要更新">
                                        <AlertTriangle className="h-2.5 w-2.5" /> Grid 已过期
                                    </span>
                                ) : activeGridImage ? (
                                    <span className="flex items-center gap-1 text-emerald-500">
                                        <CheckCircle2 className="h-2.5 w-2.5" /> Grid 已就绪
                                    </span>
                                ) : (
                                    <span>等待生成 Grid...</span>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Main Content Area: Split View or Stacked */}
                    {/* We use a stacked approach: Timeline List -> Grid Preview */}

                    {/* 1. Timeline List (List View) */}
                    {activePlan ? (
                        <div className="border rounded-md bg-muted/5 divide-y divide-border/30">
                            <div className="max-h-[280px] overflow-y-auto scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
                                {(() => {
                                    const phases = activePlan.phases || [];
                                    return phases.map((phase, index) => (
                                        <TimelinePhaseListItem
                                            key={index}
                                            phase={phase}
                                            index={index}
                                        />
                                    ));
                                })()}
                            </div>
                        </div>
                    ) : (
                        // Empty State for Plan - No generation button, just show message
                        <div className="flex flex-col items-center justify-center py-6 px-3 text-center border-2 border-dashed rounded-lg border-muted-foreground/20 bg-muted/5">
                            <Sparkles className="h-6 w-6 text-muted-foreground/30 mb-1.5" />
                            <p className="text-[10px] text-muted-foreground">暂无多镜头叙事计划</p>
                            <p className="text-[9px] text-muted-foreground/70 mt-1.5">计划将在批量生成时自动创建</p>
                        </div>
                    )}

                    {/* 2. Grid Generation Button - Grid preview moved to StartFrameSection */}
                    {activePlan && (
                        <div className="pt-1.5 border-t border-border/50">
                            {canGenerateGrid && onGenerateShotTimelineGrid ? (
                                <>
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-[10px] font-medium text-foreground flex items-center gap-1">
                                            <div className="h-1 w-1 rounded-full bg-indigo-500" />
                                            Grid 生成
                                        </h4>
                                        <button
                                            onClick={() => onGenerateShotTimelineGrid({ regeneratePlan: false, saveToPanel: true }).then(res => {
                                                if (res?.gridImage?.imageData) setLocalShotTimelineGridImage(res.gridImage.imageData);
                                                else if (res?.gridImageUrl) setLocalShotTimelineGridImage(res.gridImageUrl);
                                            })}
                                            disabled={isGeneratingShotTimelineGrid}
                                            className="text-[9px] flex items-center gap-0.5 text-muted-foreground hover:text-primary transition-colors"
                                        >
                                            <RefreshCw className={cn("h-2.5 w-2.5", isGeneratingShotTimelineGrid && "animate-spin")} />
                                            {activeGridImage ? "重新生成" : "生成 Grid"}
                                        </button>
                                    </div>
                                    {isGridOutdated && (
                                        <div className="mt-1.5 rounded-md border border-amber-200/70 bg-amber-50/50 dark:bg-amber-950/30 dark:border-amber-800 px-2 py-1 text-[9px] text-amber-700 dark:text-amber-300">
                                            <p className="flex items-center gap-1">
                                                <AlertTriangle className="h-2.5 w-2.5" />
                                                Grid 图已过期，建议重新生成
                                            </p>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="rounded-md border border-muted-foreground/20 bg-muted/5 px-2 py-1.5 text-[9px] text-muted-foreground/70">
                                    <p className="flex items-center gap-1">
                                        <AlertTriangle className="h-2.5 w-2.5" />
                                        当前模型不支持参考图像，无法生成 Grid 图
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                </div>
            )}
        </div>
    );
}

/**
 * Timeline Phase List Item (List View)
 */
function TimelinePhaseListItem({ phase, index }: { phase: ShotTimelinePhase; index: number }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const duration = phase.endTime - phase.startTime;
    const label = phase.label.replace(new RegExp(`^(Phase|C|c)\\s*\\d+\\s*[-:${String.fromCharCode(0xFF1A)}]?\\s*`, 'i'), '') || phase.label;

    return (
        <div className="bg-background">
            {/* List Item Header */}
            <div
                className="flex items-center gap-2 px-2.5 py-1.5 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                {/* Phase Number */}
                <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-semibold text-muted-foreground/70 w-8">
                        C{String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="flex items-center gap-0.5 text-[9px] text-muted-foreground/60 font-mono">
                        <Clock className="h-2.5 w-2.5" />
                        <span>{phase.startTime.toFixed(1)}s</span>
                    </div>
                </div>

                {/* Title */}
                <div className="flex-1 min-w-0">
                    <h4 className="text-[10px] font-semibold text-foreground leading-tight truncate">
                        {label}
                    </h4>
                    {!isExpanded && (
                        <p className="text-[9px] text-muted-foreground/70 truncate mt-0.5">
                            {phase.sceneDescription || phase.action || "..."}
                        </p>
                    )}
                </div>

                {/* Duration & Chevron */}
                <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[9px] text-muted-foreground/60 font-mono">
                        {duration.toFixed(1)}s
                    </span>
                    <ChevronDown className={cn("h-3 w-3 text-muted-foreground/40 transition-transform duration-200", isExpanded && "rotate-180")} />
                </div>
            </div>

            {/* Expanded Content */}
            {isExpanded && (
                <div className="px-2.5 pb-2.5 pt-1 space-y-2 bg-muted/20 border-t border-border/30">
                    {/* Time Range */}
                    <div className="flex items-center gap-1.5 text-[9px] text-muted-foreground/70">
                        <span className="font-mono">{phase.startTime.toFixed(1)}s</span>
                        <span>→</span>
                        <span className="font-mono">{phase.endTime.toFixed(1)}s</span>
                        <span className="text-muted-foreground/50">({duration.toFixed(1)}s)</span>
                    </div>

                    {/* Content Sections */}
                    <div className="space-y-1.5">
                        {/* Scene */}
                        {phase.sceneDescription && (
                            <div>
                                <div className="flex items-center gap-1 text-[9px] font-medium text-muted-foreground/80 mb-0.5">
                                    <Maximize2 className="h-2.5 w-2.5" />
                                    <span>画面</span>
                                </div>
                                <p className="text-[9px] text-foreground/80 leading-relaxed pl-4">
                                    {phase.sceneDescription}
                                </p>
                            </div>
                        )}

                        {/* Action */}
                        {phase.action && (
                            <div>
                                <div className="flex items-center gap-1 text-[9px] font-medium text-muted-foreground/80 mb-0.5">
                                    <Clapperboard className="h-2.5 w-2.5" />
                                    <span>动作</span>
                                </div>
                                <p className="text-[9px] text-foreground/80 leading-relaxed pl-4">
                                    {phase.action}
                                </p>
                            </div>
                        )}

                        {/* Camera */}
                        {phase.cameraInfo && (
                            <div>
                                <div className="flex items-center gap-1 text-[9px] font-medium text-muted-foreground/80 mb-0.5">
                                    <Camera className="h-2.5 w-2.5" />
                                    <span>运镜</span>
                                </div>
                                <div className="pl-4">
                                    <span className="inline-block px-1.5 py-0.5 bg-muted/30 rounded border border-border/40 text-[9px] text-foreground/70">
                                        {phase.cameraInfo}
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Dialogue */}
                        {(phase.dialogue || phase.narration) && (
                            <div>
                                <div className="flex items-center gap-1 text-[9px] font-medium text-muted-foreground/80 mb-0.5">
                                    <Mic className="h-2.5 w-2.5" />
                                    <span>台词</span>
                                </div>
                                <div className="pl-4 space-y-0.5">
                                    {phase.dialogue && <p className="text-[9px] italic text-foreground/70">&ldquo;{phase.dialogue}&rdquo;</p>}
                                    {phase.narration && <p className="text-[9px] italic text-muted-foreground/60">(旁白) {phase.narration}</p>}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
