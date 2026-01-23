import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import { ChevronDown, ChevronRight, Sparkles, RefreshCw, CheckCircle2, Clock, Camera, Mic, AlertTriangle, Maximize2, Clapperboard } from "lucide-react";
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
        if (panel.shotTimelineGridImageUrl) {
            if (panel.shotTimelineGridImageUrl !== localShotTimelineGridImage) {
                setLocalShotTimelineGridImage(panel.shotTimelineGridImageUrl);
            }
        }

        if (panel.shotTimelinePlanJson && !localShotTimelinePlan && !shotTimelinePlan) {
            try {
                const parsedPlan = JSON.parse(panel.shotTimelinePlanJson) as ShotTimelinePlan;
                setLocalShotTimelinePlan(parsedPlan);
            } catch (error) {
                console.error("[ShotTimelineSection] Failed to parse saved plan JSON:", error);
            }
        }
    }, [panel.shotTimelineGridImageUrl, panel.shotTimelinePlanJson, localShotTimelineGridImage, localShotTimelinePlan, shotTimelinePlan]);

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
                            {activePlan.phases?.length || 0} 阶段
                        </span>
                    )}
                </div>

                {/* Header Actions (Only show generate if expanded to avoid clutter, or always show if empty?) */}
                {/* Actually, let's keep header clean and put main actions inside or only show a mini status if collapsed */}
            </div>

            {isExpanded && (
                <div className="px-3 pb-3 pt-2 space-y-2.5 bg-background">
                    {/* Toolbar / Status Area */}
                    {!isEmpty && (
                        <div className="flex items-center justify-between text-[10px]">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                {canGenerateGrid ? (
                                    // Only show Grid status if model supports Grid generation
                                    isGridOutdated ? (
                                        <span className="flex items-center gap-1 text-amber-500" title="Grid 图需要更新">
                                            <AlertTriangle className="h-2.5 w-2.5" /> Grid 已过期
                                        </span>
                                    ) : activeGridImage ? (
                                        <span className="flex items-center gap-1 text-emerald-500">
                                            <CheckCircle2 className="h-2.5 w-2.5" /> Grid 已就绪
                                        </span>
                                    ) : (
                                        <span>等待生成 Grid...</span>
                                    )
                                ) : (
                                    // If model doesn't support Grid, show plan status only
                                    activePlan && (
                                        <span className="text-muted-foreground">
                                            计划已生成 ({activePlan.phases?.length || 0} 阶段)
                                        </span>
                                    )
                                )}
                            </div>

                        </div>
                    )}

                    {/* Main Content Area: Split View or Stacked */}
                    {/* We use a stacked approach: Timeline List -> Grid Preview */}

                    {/* 1. Timeline List (Scrollable) */}
                    {activePlan ? (
                        <div className="relative border rounded-md bg-muted/5">
                            <div className="absolute top-0 bottom-0 left-[15px] w-px bg-border z-0" /> {/* Vertical Timeline Line */}

                            <div className="max-h-[280px] overflow-y-auto p-1.5 space-y-1.5 relative z-10 scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
                                {(() => {
                                    const phases = activePlan.phases || [];
                                    const phasesLength = phases.length;
                                    return phases.map((phase, index) => (
                                        <TimelinePhaseCard
                                            key={index}
                                            phase={phase}
                                            index={index}
                                            isLast={index === phasesLength - 1}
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

                    {/* 2. Grid Image Preview (Compact) - Only show if model supports Grid generation */}
                    {activePlan && canGenerateGrid && (
                        <div className="pt-1.5 border-t border-border/50">
                            <div className="flex items-center justify-between mb-1.5">
                                <h4 className="text-[10px] font-medium text-foreground flex items-center gap-1">
                                    <div className="h-1 w-1 rounded-full bg-indigo-500" />
                                    Grid 预览
                                </h4>
                                {onGenerateShotTimelineGrid && (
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
                                )}
                            </div>

                            {activeGridImage ? (
                                <div className="group relative w-full rounded-md overflow-hidden border border-border bg-muted/20">
                                    <Image
                                        src={activeGridImage}
                                        alt="Timeline Grid"
                                        width={0}
                                        height={0}
                                        sizes="100vw"
                                        className="w-full h-auto max-h-[240px] object-contain transition-transform duration-500 group-hover:scale-105"
                                        unoptimized
                                    />
                                    {/* Overlay Actions */}
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                        <button
                                            onClick={() => onPreviewImageChange?.(activeGridImage)}
                                            className="bg-background/80 backdrop-blur-sm text-foreground hover:bg-background h-7 px-2.5 rounded-full text-[10px] font-medium shadow-sm flex items-center gap-1 transform translate-y-2 group-hover:translate-y-0 transition-all"
                                        >
                                            <Maximize2 className="h-3 w-3" />
                                            查看大图
                                        </button>
                                    </div>
                                    {isGridOutdated && (
                                        <div className="absolute top-1 right-1 bg-amber-500/90 text-white text-[9px] px-1 py-0.5 rounded flex items-center gap-0.5 shadow-sm font-medium">
                                            <AlertTriangle className="h-2.5 w-2.5" /> 已过期
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="h-20 w-full rounded-md border border-dashed border-muted-foreground/20 bg-muted/5 flex flex-col items-center justify-center text-muted-foreground gap-1">
                                    <div className="p-1 rounded-full bg-muted/20">
                                        <Camera className="h-3.5 w-3.5 opacity-50" />
                                    </div>
                                    <span className="text-[9px]">暂无 Grid 预览图</span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Hint if Grid is not supported but plan exists */}
                    {activePlan && !canGenerateGrid && (
                        <div className="pt-1.5 border-t border-border/50">
                            <div className="rounded-md border border-amber-200/70 bg-amber-50/50 dark:bg-amber-950/30 dark:border-amber-800 px-2.5 py-1.5 text-[10px] text-amber-700 dark:text-amber-300">
                                <p className="font-medium mb-0.5">当前模型不支持 Grid 图生成</p>
                                <p className="opacity-80 text-[9px]">
                                    Grid 图需要模型支持多镜头叙事（text+image 类型）和参考图像功能。当前模型不支持这些功能，无法生成 Grid 图。
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

/**
 * Compact Timeline Phase Card
 */
/**
 * Compact Timeline Phase Card (Redesigned)
 */
function TimelinePhaseCard({ phase, index, isLast }: { phase: ShotTimelinePhase; index: number; isLast: boolean }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const duration = phase.endTime - phase.startTime;

    return (
        <div className="relative pl-6 group">
            {/* Timeline Dot & Line */}
            <div
                className={cn(
                    "absolute left-[11px] top-6 h-2 w-2 rounded-full border-2 border-background z-20 transition-colors",
                    isExpanded ? "bg-primary ring-2 ring-primary/20" : "bg-muted-foreground/40 group-hover:bg-primary/60"
                )}
            />
            {/* Line connecting to next item - logic handled by parent container's absolute line, 
                 but if we need per-item lines we can add it here. 
                 The parent has `absolute top-0 bottom-0 left-[19px]`, so we align our dot to that (19px is roughly center of 2.5w ~ 10px? No.
                 Parent line left is 19px.
                 My dot left is 11px?
                 Let's adjust dot to align with parent line. 
                 Parent line left=19px. 
                 Dot center should be 19.5px.
                 If dot is w-2 (8px), left should be 19.5 - 4 = 15.5px.
                 Let's Set left-[15px] to match previous code.
            */}
            <div
                className={cn(
                    "absolute left-[15px] top-3 h-2 w-2 rounded-full border-2 border-background z-20 transition-colors",
                    isExpanded ? "bg-primary ring-1.5 ring-primary/20" : "bg-muted-foreground/40 group-hover:bg-primary/60"
                )}
            />


            <div
                className={cn(
                    "rounded-lg border bg-card transition-all duration-200 overflow-hidden",
                    isExpanded ? "border-primary/20 shadow-md ring-1 ring-primary/5" : "border-border/40 hover:border-border/80 hover:shadow-sm"
                )}
            >
                {/* Header - Designed to match the "Compact/Card" reference */}
                <div
                    className="flex items-start gap-2 p-2 cursor-pointer hover:bg-muted/10 transition-colors"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    {/* Fixed C01 / Time Block */}
                    <div className="flex flex-col gap-0.5 shrink-0 mt-0.5">
                        <span className="text-xs font-bold text-muted-foreground/50 leading-none">
                            C{String(index + 1).padStart(2, '0')}
                        </span>
                        <div className="flex items-center gap-0.5 text-[9px] text-muted-foreground/70 font-mono">
                            <Clock className="h-2 w-2" />
                            {phase.startTime.toFixed(1)}s
                        </div>
                    </div>

                    {/* Title & Chevron */}
                    <div className="flex-1 min-w-0 flex items-start justify-between">
                        <div className="space-y-0.5">
                            <h4 className="text-xs font-bold text-foreground leading-tight">
                                {phase.label.replace(new RegExp(`^(Phase|C|c)\\s*\\d+\\s*[-:${String.fromCharCode(0xFF1A)}]?\\s*`, 'i'), '') || phase.label}
                            </h4>
                            {!isExpanded && (
                                <p className="text-[10px] text-muted-foreground truncate opacity-80 max-w-[200px]">
                                    {phase.sceneDescription || "..."}
                                </p>
                            )}
                        </div>

                        <ChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground/30 transition-transform duration-200 mt-0.5", isExpanded && "rotate-180")} />
                    </div>
                </div>

                {/* Expanded Content */}
                {isExpanded && (
                    <div className="px-3 pb-3 pt-1 space-y-2.5">
                        {/* Time Badges */}
                        <div className="flex items-center gap-1.5">
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-muted/30 border border-border/30 text-[10px] text-muted-foreground font-medium">
                                时长: {duration.toFixed(1)}s
                            </span>
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-muted/30 border border-border/30 text-[10px] text-muted-foreground font-medium">
                                {phase.startTime.toFixed(1)}s - {phase.endTime.toFixed(1)}s
                            </span>
                        </div>

                        {/* Content Sections */}
                        <div className="space-y-2.5">
                            {/* Scene */}
                            <div className="space-y-1">
                                <div className="flex items-center gap-1 text-muted-foreground">
                                    <Maximize2 className="h-3 w-3" />
                                    <span className="text-[10px] font-semibold">画面</span>
                                </div>
                                <p className="text-[10px] text-foreground/90 leading-relaxed pl-4">
                                    {phase.sceneDescription || "暂无画面描述"}
                                </p>
                            </div>

                            {/* Action */}
                            {phase.action && (
                                <div className="space-y-1">
                                    <div className="flex items-center gap-1 text-muted-foreground">
                                        <Clapperboard className="h-3 w-3" />
                                        <span className="text-[10px] font-semibold">动作</span>
                                    </div>
                                    <p className="text-[10px] text-foreground/90 leading-relaxed pl-4">
                                        {phase.action}
                                    </p>
                                </div>
                            )}

                            {/* Camera */}
                            <div className="space-y-1">
                                <div className="flex items-center gap-1 text-muted-foreground">
                                    <Camera className="h-3 w-3" />
                                    <span className="text-[10px] font-semibold">运镜</span>
                                </div>
                                <div className="ml-4">
                                    <div className="inline-block px-2 py-1 bg-muted/20 rounded-md border border-border/40 text-[10px] text-foreground/80">
                                        {phase.cameraInfo || "35mm, 固定镜头"}
                                    </div>
                                </div>
                            </div>

                            {/* Dialogue (Optional) */}
                            {(phase.dialogue || phase.narration) && (
                                <div className="space-y-1">
                                    <div className="flex items-center gap-1 text-muted-foreground">
                                        <Mic className="h-3 w-3" />
                                        <span className="text-[10px] font-semibold">台词</span>
                                    </div>
                                    <div className="ml-4 space-y-0.5">
                                        {phase.dialogue && <p className="text-[10px] italic text-foreground/80">&ldquo;{phase.dialogue}&rdquo;</p>}
                                        {phase.narration && <p className="text-[10px] italic text-muted-foreground">(旁白) {phase.narration}</p>}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
