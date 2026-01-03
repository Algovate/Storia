"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { ChevronRight, Edit2, Video, Info, Volume2, Zap, Loader2, AlertTriangle } from "lucide-react";
import type { Panel, Character, SoundDesignSpec } from "@/types/project";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "@/lib/soundDesign";
import { formatTime } from "@/lib/timelineConfig";

// Sub-components
import { EditTab } from "./panel-detail/EditTab";
import { InfoTab } from "./panel-detail/InfoTab";
import { VideoTab } from "./panel-detail/VideoTab";

// Existing components
import { SoundEffectEditor } from "./SoundEffectEditor";
import { BGMPlanEditor } from "./BGMPlanEditor";
import { Button, Card, CardContent, Separator } from "@/components/ui";
import { useSunoGeneration } from "@/hooks/useSunoGeneration";

interface PanelDetailTabsProps {
    panel: Panel;
    videoModel?: string | null;
    characters?: Character[]; // For sound design
    // Edit
    onPanelChange: (field: string, value: string) => void;
    onSavePanel: () => Promise<void>;
    hasUnsavedChanges: boolean;
    isSaving: boolean;
    // Manual approval
    onApprove?: () => Promise<void>;
    isApproving?: boolean;
    // Audio/Video
    videoConfig?: {
        duration: number;
        cameraMotion: string;
        transitionType: string;
        bgmMood: string;
        durationLocked?: boolean;
    };
    onVideoConfigChange?: (field: string, value: string | number | boolean) => void;
    // Smart video adjust
    onSmartVideoAdjust?: (scope?: "audio" | "video" | "all") => Promise<void>;
    onGenerateEndFrame?: () => void;
    onStartFrameChange?: (url: string | null) => void;
    isAnalyzingVideo?: boolean;
    isGeneratingEndFrame?: boolean;
    onInsertPanel?: (imageUrl: string) => void;
    onPreviewImageChange?: (url: string | null) => void;
    onCollapse?: () => void;
    currentTotalDuration?: number;
    recommendedTotalDuration?: number | null;
    targetDuration?: number | null;
    recommendedCount?: number;
    panelCount?: number;
}

type TabType = "edit" | "video" | "sound" | "info";



const PANEL_STATUS_LABELS: Record<string, string> = {
    PENDING: "待生成",
    GENERATING: "生成中",
    CHECKING: "校验中",
    APPROVED: "已通过",
    REJECTED: "已驳回",
    FAILED: "已失败",
};

const PANEL_STATUS_STYLES: Record<string, string> = {
    PENDING: "bg-blue-50 text-blue-700 border-blue-100",
    GENERATING: "bg-amber-50 text-amber-700 border-amber-100",
    CHECKING: "bg-sky-50 text-sky-700 border-sky-100",
    APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-100",
    REJECTED: "bg-rose-50 text-rose-700 border-rose-100",
    FAILED: "bg-rose-50 text-rose-700 border-rose-100",
};

export function PanelDetailTabs({
    panel,
    // characters prop kept for API compatibility but not used in this component
    videoModel,

    onPanelChange,
    onSavePanel,
    hasUnsavedChanges,
    isSaving,
    onApprove,
    isApproving = false,
    videoConfig,
    onVideoConfigChange,
    onSmartVideoAdjust,
    onGenerateEndFrame,
    onStartFrameChange,
    isAnalyzingVideo = false,
    isGeneratingEndFrame = false,
    onInsertPanel,
    onPreviewImageChange,
    onCollapse,
    currentTotalDuration,
    recommendedTotalDuration,
    targetDuration,
    recommendedCount,
    panelCount,
}: PanelDetailTabsProps) {
    const [activeTab, setActiveTab] = useState<TabType>("edit");
    const [isBatchGenerating, setIsBatchGenerating] = useState(false);

    const hasImage = !!panel.imageUrl;
    const hasAudio = !!panel.audioUrl;
    const hasVideo = !!panel.videoUrl;
    const statusLabel = PANEL_STATUS_LABELS[panel.status] ?? panel.status;
    const statusStyle = PANEL_STATUS_STYLES[panel.status] ?? "bg-muted text-muted-foreground border-muted";

    // Local state for end frame (synced via onVideoConfigChange eventually, assuming backend supports 'endImage')
    // We need to store this in panel or videoConfig. For now, let's assume we pass it to onVideoConfigChange as a special field or handle it here.
    // Actually, looking at PanelDetailTabsProps, we have onVideoConfigChange(field, value).
    // Let's assume field 'endImage' is valid or we add it.

    const handleEndFrameChange = (url: string | null) => {
        if (onVideoConfigChange) {
            onVideoConfigChange("endImage", url || ""); // Pass empty string to clear
        }
    };

    const { generateForProject, generateForPanel, isGenerating: isSunoGenerating } = useSunoGeneration({
        projectId: panel.projectId,
        onSuccess: () => {
            setIsBatchGenerating(false);
        },
        onError: () => {
            setIsBatchGenerating(false);
        },
    });

    const handleAutoGenerate = async () => {
        setIsBatchGenerating(true);
        try {
            // Only generate for the current panel
            await generateForPanel(panel.id, { generateBGM: true, generateSFX: true });
        } catch (err) {
            console.error("Failed to generate audio for panel:", err);
        }
    };

    // Helper: Check if panel can be manually approved
    const canManuallyApprove = (panel.status === "REJECTED" || panel.status === "FAILED") && hasImage && !!onApprove;

    // Parse sound design spec
    const soundDesignSpec = parseSoundDesignSpec(
        typeof panel.soundDesignSpec === 'string' ? panel.soundDesignSpec : null
    ) || {};

    // Handle sound design changes
    const handleSoundDesignChange = (spec: SoundDesignSpec) => {
        const serialized = serializeSoundDesignSpec(spec);
        onPanelChange("soundDesignSpec", serialized || "");
    };

    const tabs: { id: TabType; label: string; icon: React.ElementType }[] = [
        { id: "edit", label: "编辑", icon: Edit2 },
        { id: "video", label: "视频", icon: Video },
        { id: "sound", label: "声音", icon: Volume2 },
        { id: "info", label: "信息", icon: Info },
    ];

    const formatDeltaLabel = (value: number | null | undefined) => {
        if (value === null || value === undefined) return "-";
        if (Math.abs(value) < 0.5) return "对齐";
        return `${value > 0 ? "+" : "-"}${formatTime(Math.abs(value))}`;
    };

    const getDeltaClass = (value: number | null | undefined) => {
        if (value === null || value === undefined) return "text-muted-foreground";
        if (Math.abs(value) < 2) return "text-emerald-600";
        return value > 0 ? "text-red-600" : "text-amber-600";
    };

    const getDeltaBadgeClass = (value: number | null | undefined) => {
        if (value === null || value === undefined) return "text-muted-foreground bg-muted/30 border-border/60";
        if (Math.abs(value) < 2) return "text-emerald-700 bg-emerald-50 border-emerald-200";
        return value > 0
            ? "text-red-700 bg-red-50 border-red-200"
            : "text-amber-700 bg-amber-50 border-amber-200";
    };

    const getDeltaBarClass = (value: number | null | undefined) => {
        if (value === null || value === undefined) return "bg-muted-foreground/40";
        if (Math.abs(value) < 2) return "bg-emerald-500";
        return value > 0 ? "bg-red-500" : "bg-amber-500";
    };

    const currentDelta = targetDuration !== null && targetDuration !== undefined && currentTotalDuration !== undefined
        ? currentTotalDuration - targetDuration
        : null;
    const recommendedDelta = targetDuration !== null && targetDuration !== undefined && recommendedTotalDuration !== null && recommendedTotalDuration !== undefined
        ? recommendedTotalDuration - targetDuration
        : null;
    const coverageLabel = recommendedCount !== undefined && panelCount !== undefined && panelCount > 0
        ? `${recommendedCount}/${panelCount}`
        : null;

    return (
        <div className="flex flex-col h-full bg-background relative">
            {/* Header + Tabs */}
            <div className="shrink-0 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
                <div className="px-2 pt-2 pb-1">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[10px] text-muted-foreground">分镜</span>
                            <span className="text-[13px] font-semibold leading-none">#{panel.order + 1}</span>
                            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground ml-1.5">
                                <span className={cn("h-1.5 w-1.5 rounded-full", hasImage ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                                图像
                                <span className={cn("h-1.5 w-1.5 rounded-full", hasAudio ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                                配音
                                <span className={cn("h-1.5 w-1.5 rounded-full", (soundDesignSpec.bgm?.trackId || soundDesignSpec.soundEffects?.some(s => s.trackId)) ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                                音效
                                <span className={cn("h-1.5 w-1.5 rounded-full", hasVideo ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                                视频
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            {onCollapse && (
                                <button
                                    type="button"
                                    onClick={onCollapse}
                                    className="h-7 w-7 rounded-md border border-border/60 bg-background/70 text-muted-foreground hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                                    aria-label="收起分镜详情"
                                    title="收起分镜详情"
                                >
                                    <ChevronRight className="h-4 w-4" />
                                </button>
                            )}
                            <span className={cn("text-[10px] font-medium px-2 py-0.5 rounded-full border", statusStyle)}>
                                {statusLabel}
                            </span>
                        </div>
                    </div>
                </div>
                {(recommendedTotalDuration !== null || recommendedDelta !== null || coverageLabel !== null) && (
                    <div className="px-2 pb-1">
                        <div className="flex flex-wrap items-center gap-1 text-[10px]">
                            {coverageLabel && (
                                <span className="px-1.5 py-0.5 rounded-full border bg-muted/20 text-muted-foreground">
                                    覆盖 {coverageLabel}
                                </span>
                            )}
                            {recommendedDelta !== null && (
                                <span className={cn("px-2 py-0.5 rounded-full border flex items-center gap-1", getDeltaBadgeClass(recommendedDelta))}>
                                    <span className={cn("h-3 w-0.5 rounded-full", getDeltaBarClass(recommendedDelta))} />
                                    <AlertTriangle className="h-3 w-3" />
                                    应用后偏差 {formatDeltaLabel(recommendedDelta)}
                                </span>
                            )}
                        </div>
                    </div>
                )}
                <div className="grid grid-cols-4 gap-0.5 px-2 pb-1">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={cn(
                                "flex items-center justify-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium transition-all",
                                activeTab === tab.id
                                    ? "bg-primary/10 text-primary border-primary/40"
                                    : "bg-muted/30 text-muted-foreground border-transparent hover:text-foreground hover:bg-muted/60"
                            )}
                        >
                            <tab.icon className="h-3 w-3" />
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto px-3 py-2.5 scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                {activeTab === "edit" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <EditTab
                            panel={panel}
                            onPanelChange={onPanelChange}
                        />
                    </div>
                )}

                {activeTab === "video" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <VideoTab
                            panel={panel}
                            videoConfig={videoConfig}
                            videoModel={videoModel}
                            onVideoConfigChange={onVideoConfigChange}
                            onSmartVideoAdjust={onSmartVideoAdjust}
                            onGenerateEndFrame={onGenerateEndFrame}
                            onStartFrameChange={onStartFrameChange}
                            isAnalyzingVideo={isAnalyzingVideo}
                            isGeneratingEndFrame={isGeneratingEndFrame}
                            onEndFrameChange={handleEndFrameChange}
                            endFrameUrl={(videoConfig as any)?.endImage} // Temporary cast until interface updated
                            onInsertPanel={onInsertPanel}
                            onPreviewImageChange={onPreviewImageChange}
                        />
                    </div>
                )}

                {activeTab === "sound" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-3">
                        {!hasImage ? (
                            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-2">
                                <div className="bg-muted p-2.5 rounded-full">
                                    <Volume2 className="h-5 w-5 opacity-50" />
                                </div>
                                <p className="text-xs">请先生成漫画图片</p>
                            </div>
                        ) : (
                            <>


                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h4 className="text-sm font-medium flex items-center gap-2">
                                                <div className="h-1 w-1 rounded-full bg-primary/50" />
                                                音效设计
                                            </h4>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                为分镜添加音效和背景音乐
                                            </p>
                                        </div>
                                        <Button
                                            onClick={handleAutoGenerate}
                                            disabled={isBatchGenerating || isSunoGenerating}
                                            size="sm"
                                            variant="outline"
                                            className="h-6.5 px-2 text-[11px] gap-1.5"
                                            title="自动分析画面内容并生成音效"
                                        >
                                            {isBatchGenerating || isSunoGenerating ? (
                                                <>
                                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                                    生成中...
                                                </>
                                            ) : (
                                                <>
                                                    <Zap className="h-2.5 w-2.5" />
                                                    自动生成
                                                </>
                                            )}
                                        </Button>
                                    </div>
                                    <SoundEffectEditor
                                        soundEffects={soundDesignSpec.soundEffects || []}
                                        videoDuration={videoConfig?.duration || 5}
                                        onChange={(effects) => {
                                            handleSoundDesignChange({
                                                ...soundDesignSpec,
                                                soundEffects: effects,
                                            });
                                        }}
                                        panelId={panel.id}
                                        projectId={panel.projectId}
                                    />
                                </div>

                                <Separator />

                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h4 className="text-sm font-medium flex items-center gap-2">
                                                <div className="h-1 w-1 rounded-full bg-primary/50" />
                                                背景音乐
                                            </h4>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                配置背景音乐的情绪、BPM 和淡入淡出效果
                                            </p>
                                        </div>
                                    </div>
                                    <BGMPlanEditor
                                        bgm={soundDesignSpec.bgm || null}
                                        videoDuration={videoConfig?.duration || 5}
                                        onChange={(bgm) => {
                                            handleSoundDesignChange({
                                                ...soundDesignSpec,
                                                bgm: bgm ?? undefined,
                                            });
                                        }}
                                        panelId={panel.id}
                                        projectId={panel.projectId}
                                    />
                                </div>
                            </>
                        )}
                    </div>
                )}

                {activeTab === "info" && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <InfoTab
                            panel={panel}
                            hasImage={hasImage}
                            canManuallyApprove={canManuallyApprove}
                            onApprove={onApprove}
                            isApproving={isApproving}
                        />
                    </div>
                )}
            </div>

            {/* Global Save Button */}
            {hasUnsavedChanges && (
                <div className="shrink-0 border-t bg-background/95 px-3 py-2 animate-in slide-in-from-bottom-2 fade-in duration-300">
                    <Button
                        onClick={onSavePanel}
                        disabled={isSaving}
                        size="sm"
                        className="w-full shadow-sm bg-green-600 hover:bg-green-700 text-white rounded-md h-8"
                    >
                        {isSaving ? (
                            <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                        ) : (
                            // Use a simple Save icon or text
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="mr-2"
                            >
                                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                                <polyline points="17 21 17 13 7 13 7 21" />
                                <polyline points="7 3 7 8 15 8" />
                            </svg>
                        )}
                        保存更改
                    </Button>
                </div>
            )}
        </div>
    );
}
