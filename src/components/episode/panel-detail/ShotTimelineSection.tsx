import { useState, useEffect } from "react";
import Image from "next/image";
import { ChevronDown, ChevronRight, Sparkles, RefreshCw, CheckCircle2, Clock, Camera, Mic, AlertTriangle, Maximize2, Clapperboard } from "lucide-react";
import { DryRunDialog } from "@/components/common/DryRunDialog";
import type { Panel } from "@/types/episode";
import type { ShotTimelinePlan, ShotTimelinePhase } from "@/types/keyframes";
import { cn } from "@/lib/infra/utils";

interface ShotTimelineSectionProps {
    panel: Panel;
    onPreviewImageChange?: (url: string | null) => void;
    onGenerateShotTimelinePlan?: (options?: { saveToPanel?: boolean; dryRun?: boolean }) => Promise<{ plan: ShotTimelinePlan; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean; dryRunResult?: any }>;
    onGenerateShotTimelineGrid?: (options?: { saveToPanel?: boolean; regeneratePlan?: boolean }) => Promise<{ plan: ShotTimelinePlan; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean }>;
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
    const [localShotTimelinePlan, setLocalShotTimelinePlan] = useState<ShotTimelinePlan | null>(shotTimelinePlan || null);
    const [localShotTimelineGridImage, setLocalShotTimelineGridImage] = useState<string | null>(shotTimelineGridImage || null);

    // Dry Run State
    const [isDryRunOpen, setIsDryRunOpen] = useState(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [dryRunData, setDryRunData] = useState<any>(null);
    const [isDryRunLoading, setIsDryRunLoading] = useState(false);

    // Automation toggles
    const [autoGenerateGrid, setAutoGenerateGrid] = useState(false);
    const [autoRegeneratePlan, setAutoRegeneratePlan] = useState(false);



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
    const planUpdatedAt = panel.shotTimelineUpdatedAt;
    const gridUpdatedAt = panel.shotTimelineGridUpdatedAt;
    const isGridOutdated = planUpdatedAt && gridUpdatedAt && new Date(gridUpdatedAt) < new Date(planUpdatedAt);

    // Empty state check
    const isEmpty = !activePlan && !activeGridImage;

    return (
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm overflow-hidden">
            {/* Header */}
            <div
                className="flex items-center justify-between px-3 py-2 bg-muted/30 cursor-pointer select-none border-b border-border/40 hover:bg-muted/50 transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-center gap-2">
                    {isExpanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                    <span className="text-sm font-semibold">分镜时间轴</span>
                    {activePlan && (
                        <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-medium">
                            {activePlan.phases?.length || 0} 阶段
                        </span>
                    )}
                </div>

                {/* Header Actions (Only show generate if expanded to avoid clutter, or always show if empty?) */}
                {/* Actually, let's keep header clean and put main actions inside or only show a mini status if collapsed */}
            </div>

            {isExpanded && (
                <div className="p-3 space-y-4 bg-background">
                    {/* Toolbar / Status Area */}
                    {!isEmpty && (
                        <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2 text-muted-foreground">
                                {isGridOutdated ? (
                                    <span className="flex items-center gap-1 text-amber-500" title="Grid 图需要更新">
                                        <AlertTriangle className="h-3 w-3" /> Grid 已过期
                                    </span>
                                ) : activeGridImage ? (
                                    <span className="flex items-center gap-1 text-emerald-500">
                                        <CheckCircle2 className="h-3 w-3" /> Grid 已就绪
                                    </span>
                                ) : (
                                    <span>等待生成 Grid...</span>
                                )}
                            </div>

                            {/* Primary Generate Button (Plan) */}
                            <div className="flex gap-2 items-center">
                                {onGenerateShotTimelinePlan && (
                                    <>
                                        <div className="flex items-center gap-1.5 mr-1">
                                            <input
                                                type="checkbox"
                                                id="autoGenGrid"
                                                className="h-3 w-3 rounded border-gray-300 text-primary focus:ring-primary"
                                                checked={autoGenerateGrid}
                                                onChange={(e) => setAutoGenerateGrid(e.target.checked)}
                                            />
                                            <label htmlFor="autoGenGrid" className="text-[10px] text-muted-foreground cursor-pointer select-none whitespace-nowrap">
                                                生成后自动生成Grid
                                            </label>
                                        </div>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onGenerateShotTimelinePlan({ saveToPanel: true }).then(async res => {
                                                    if (res?.plan) setLocalShotTimelinePlan(res.plan);

                                                    // Chained Grid Generation
                                                    if (autoGenerateGrid && res?.savedPlan && onGenerateShotTimelineGrid) {
                                                        try {
                                                            const gridRes = await onGenerateShotTimelineGrid({ saveToPanel: true, regeneratePlan: false });
                                                            if (gridRes?.gridImage?.imageData) setLocalShotTimelineGridImage(gridRes.gridImage.imageData);
                                                            else if (gridRes?.gridImageUrl) setLocalShotTimelineGridImage(gridRes.gridImageUrl);
                                                        } catch (error) {
                                                            console.error("Auto grid generation failed:", error);
                                                        }
                                                    }
                                                });
                                            }}
                                            onContextMenu={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                // Handle Dry Run
                                                setIsDryRunOpen(true);
                                                setIsDryRunLoading(true);
                                                onGenerateShotTimelinePlan({ dryRun: true })
                                                    .then(res => {
                                                        if (res.dryRunResult) {
                                                            setDryRunData(res.dryRunResult);
                                                        }
                                                    })
                                                    .catch(err => {
                                                        setDryRunData({ error: err.message });
                                                    })
                                                    .finally(() => {
                                                        setIsDryRunLoading(false);
                                                    });
                                            }}
                                            disabled={isGeneratingShotTimelinePlan || isGeneratingShotTimelineGrid}
                                            className="h-6 px-2 rounded border border-border bg-background hover:bg-accent hover:text-accent-foreground text-[10px] flex items-center gap-1 transition-colors"
                                            title="左键: 生成计划 | 右键: 生成预演 (Dry Run)"
                                        >
                                            <Sparkles className="h-3 w-3" />
                                            {activePlan ? "重新生成计划" : "生成计划"}
                                        </button>

                                        <DryRunDialog
                                            open={isDryRunOpen}
                                            onOpenChange={setIsDryRunOpen}
                                            data={dryRunData}
                                            isLoading={isDryRunLoading}
                                        />
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Main Content Area: Split View or Stacked */}
                    {/* We use a stacked approach: Timeline List -> Grid Preview */}

                    {/* 1. Timeline List (Scrollable) */}
                    {activePlan ? (
                        <div className="relative border rounded-md bg-muted/5">
                            <div className="absolute top-0 bottom-0 left-[19px] w-px bg-border z-0" /> {/* Vertical Timeline Line */}

                            <div className="max-h-[320px] overflow-y-auto p-2 space-y-2 relative z-10 scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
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
                        // Empty State for Plan
                        <div className="flex flex-col items-center justify-center py-8 px-4 text-center border-2 border-dashed rounded-lg border-muted-foreground/20 bg-muted/5">
                            <Sparkles className="h-8 w-8 text-muted-foreground/30 mb-2" />
                            <p className="text-xs text-muted-foreground mb-3">暂无分镜时间轴计划</p>
                            {onGenerateShotTimelinePlan && (
                                <button
                                    onClick={() => onGenerateShotTimelinePlan?.({ saveToPanel: true }).then(res => {
                                        if (res?.plan) setLocalShotTimelinePlan(res.plan);
                                    })}
                                    onContextMenu={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        // Handle Dry Run
                                        setIsDryRunOpen(true);
                                        setIsDryRunLoading(true);
                                        onGenerateShotTimelinePlan?.({ dryRun: true })
                                            .then(res => {
                                                if (res.dryRunResult) {
                                                    setDryRunData(res.dryRunResult);
                                                }
                                            })
                                            .catch(err => {
                                                setDryRunData({ error: err.message });
                                            })
                                            .finally(() => {
                                                setIsDryRunLoading(false);
                                            });
                                    }}
                                    disabled={isGeneratingShotTimelinePlan}
                                    className="px-3 py-1.5 bg-primary text-primary-foreground text-xs rounded-md shadow hover:bg-primary/90 transition-colors flex items-center gap-1.5"
                                    title="左键: 生成计划 | 右键: 生成预演 (Dry Run)"
                                >
                                    {isGeneratingShotTimelinePlan ? <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-current" /> : <Sparkles className="h-3 w-3" />}
                                    生成分镜计划
                                </button>
                            )}
                        </div>
                    )}

                    {/* 2. Grid Image Preview (Compact) */}
                    {activePlan && (
                        <div className="pt-2 border-t border-border/50">
                            <div className="flex items-center justify-between mb-2">
                                <h4 className="text-xs font-medium text-foreground flex items-center gap-1.5">
                                    <div className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                                    Grid 预览
                                </h4>
                                {onGenerateShotTimelineGrid && (
                                    <div className="flex items-center gap-2">
                                        <div className="flex items-center gap-1.5">
                                            <input
                                                type="checkbox"
                                                id="autoRegenPlan"
                                                className="h-3 w-3 rounded border-gray-300 text-primary focus:ring-primary"
                                                checked={autoRegeneratePlan}
                                                onChange={(e) => setAutoRegeneratePlan(e.target.checked)}
                                            />
                                            <label htmlFor="autoRegenPlan" className="text-[10px] text-muted-foreground cursor-pointer select-none whitespace-nowrap">
                                                生成前先重新生成Plan
                                            </label>
                                        </div>
                                        <button
                                            onClick={() => onGenerateShotTimelineGrid({ regeneratePlan: autoRegeneratePlan, saveToPanel: true }).then(res => {
                                                if (res?.gridImage?.imageData) setLocalShotTimelineGridImage(res.gridImage.imageData);
                                                else if (res?.gridImageUrl) setLocalShotTimelineGridImage(res.gridImageUrl);

                                                if (res?.plan && autoRegeneratePlan) setLocalShotTimelinePlan(res.plan);
                                            })}
                                            disabled={isGeneratingShotTimelineGrid || isGeneratingShotTimelinePlan}
                                            className="text-[10px] flex items-center gap-1 text-muted-foreground hover:text-primary transition-colors"
                                        >
                                            <RefreshCw className={cn("h-3 w-3", isGeneratingShotTimelineGrid && "animate-spin")} />
                                            {activeGridImage ? "重新生成 Grid" : "生成 Grid"}
                                        </button>
                                    </div>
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
                                        className="w-full h-auto max-h-[300px] object-contain transition-transform duration-500 group-hover:scale-105"
                                        unoptimized
                                    />
                                    {/* Overlay Actions */}
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                        <button
                                            onClick={() => onPreviewImageChange?.(activeGridImage)}
                                            className="bg-background/80 backdrop-blur-sm text-foreground hover:bg-background h-8 px-3 rounded-full text-xs font-medium shadow-sm flex items-center gap-1.5 transform translate-y-2 group-hover:translate-y-0 transition-all"
                                        >
                                            <Maximize2 className="h-3.5 w-3.5" />
                                            查看大图
                                        </button>
                                    </div>
                                    {isGridOutdated && (
                                        <div className="absolute top-1.5 right-1.5 bg-amber-500/90 text-white text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1 shadow-sm font-medium">
                                            <AlertTriangle className="h-3 w-3" /> 已过期
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="h-24 w-full rounded-md border border-dashed border-muted-foreground/20 bg-muted/5 flex flex-col items-center justify-center text-muted-foreground gap-1.5">
                                    <div className="p-1.5 rounded-full bg-muted/20">
                                        <Camera className="h-4 w-4 opacity-50" />
                                    </div>
                                    <span className="text-[10px]">暂无 Grid 预览图</span>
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
                    "absolute left-[15px] top-4 h-2.5 w-2.5 rounded-full border-2 border-background z-20 transition-colors",
                    isExpanded ? "bg-primary ring-2 ring-primary/20" : "bg-muted-foreground/40 group-hover:bg-primary/60"
                )}
            />


            <div
                className={cn(
                    "rounded-xl border bg-card transition-all duration-200 overflow-hidden",
                    isExpanded ? "border-primary/20 shadow-md ring-1 ring-primary/5" : "border-border/40 hover:border-border/80 hover:shadow-sm"
                )}
            >
                {/* Header - Designed to match the "Compact/Card" reference */}
                <div
                    className="flex items-start gap-3 p-3 cursor-pointer hover:bg-muted/10 transition-colors"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    {/* Fixed C01 / Time Block */}
                    <div className="flex flex-col gap-1 shrink-0 mt-0.5">
                        <span className="text-sm font-bold text-muted-foreground/50 leading-none">
                            C{String(index + 1).padStart(2, '0')}
                        </span>
                        <div className="flex items-center gap-0.5 text-[10px] text-muted-foreground/70 font-mono">
                            <Clock className="h-2.5 w-2.5" />
                            {phase.startTime.toFixed(1)}s
                        </div>
                    </div>

                    {/* Title & Chevron */}
                    <div className="flex-1 min-w-0 flex items-start justify-between">
                        <div className="space-y-1">
                            <h4 className="text-sm font-bold text-foreground leading-tight">
                                {phase.label.replace(new RegExp(`^(Phase|C|c)\\s*\\d+\\s*[-:${String.fromCharCode(0xFF1A)}]?\\s*`, 'i'), '') || phase.label}
                            </h4>
                            {!isExpanded && (
                                <p className="text-[11px] text-muted-foreground truncate opacity-80 max-w-[200px]">
                                    {phase.sceneDescription || "..."}
                                </p>
                            )}
                        </div>

                        <ChevronDown className={cn("h-4 w-4 text-muted-foreground/30 transition-transform duration-200 mt-0.5", isExpanded && "rotate-180")} />
                    </div>
                </div>

                {/* Expanded Content */}
                {isExpanded && (
                    <div className="px-4 pb-4 pt-1 space-y-4">
                        {/* Time Badges */}
                        <div className="flex items-center gap-2">
                            <span className="inline-flex items-center px-2 py-1 rounded-md bg-muted/30 border border-border/30 text-[11px] text-muted-foreground font-medium">
                                时长: {duration.toFixed(1)}s
                            </span>
                            <span className="inline-flex items-center px-2 py-1 rounded-md bg-muted/30 border border-border/30 text-[11px] text-muted-foreground font-medium">
                                {phase.startTime.toFixed(1)}s - {phase.endTime.toFixed(1)}s
                            </span>
                        </div>

                        {/* Content Sections */}
                        <div className="space-y-3.5">
                            {/* Scene */}
                            <div className="space-y-1.5">
                                <div className="flex items-center gap-1.5 text-muted-foreground">
                                    <Maximize2 className="h-3.5 w-3.5" />
                                    <span className="text-[11px] font-semibold">画面</span>
                                </div>
                                <p className="text-xs text-foreground/90 leading-relaxed pl-5">
                                    {phase.sceneDescription || "暂无画面描述"}
                                </p>
                            </div>

                            {/* Action */}
                            {phase.action && (
                                <div className="space-y-1.5">
                                    <div className="flex items-center gap-1.5 text-muted-foreground">
                                        <Clapperboard className="h-3.5 w-3.5" />
                                        <span className="text-[11px] font-semibold">动作</span>
                                    </div>
                                    <p className="text-xs text-foreground/90 leading-relaxed pl-5">
                                        {phase.action}
                                    </p>
                                </div>
                            )}

                            {/* Camera */}
                            <div className="space-y-1.5">
                                <div className="flex items-center gap-1.5 text-muted-foreground">
                                    <Camera className="h-3.5 w-3.5" />
                                    <span className="text-[11px] font-semibold">运镜</span>
                                </div>
                                <div className="ml-5">
                                    <div className="inline-block px-3 py-1.5 bg-muted/20 rounded-md border border-border/40 text-xs text-foreground/80">
                                        {phase.cameraInfo || "35mm, 固定镜头"}
                                    </div>
                                </div>
                            </div>

                            {/* Dialogue (Optional) */}
                            {(phase.dialogue || phase.narration) && (
                                <div className="space-y-1.5">
                                    <div className="flex items-center gap-1.5 text-muted-foreground">
                                        <Mic className="h-3.5 w-3.5" />
                                        <span className="text-[11px] font-semibold">台词</span>
                                    </div>
                                    <div className="ml-5 space-y-1">
                                        {phase.dialogue && <p className="text-xs italic text-foreground/80">&ldquo;{phase.dialogue}&rdquo;</p>}
                                        {phase.narration && <p className="text-xs italic text-muted-foreground">(旁白) {phase.narration}</p>}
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
