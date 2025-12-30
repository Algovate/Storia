"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Edit2, Video, Info, Volume2, Clock, Wand2, Zap, Layers, Video as VideoIcon, Loader2 } from "lucide-react";
import type { Panel, Character, SoundDesignSpec } from "@/types/project";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "@/lib/soundDesign";

// Sub-components
import { EditTab } from "./panel-detail/EditTab";
import { InfoTab } from "./panel-detail/InfoTab";

// Existing components
import { SoundEffectEditor } from "./SoundEffectEditor";
import { BGMPlanEditor } from "./BGMPlanEditor";
import { Button, Card, CardContent, Slider, Separator, Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui";
import { useSunoGeneration } from "@/hooks/useSunoGeneration";

interface PanelDetailTabsProps {
    panel: Panel;
    comicMode?: string;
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
    };
    onVideoConfigChange?: (field: string, value: string | number) => void;
    // Smart video adjust
    onSmartVideoAdjust?: (scope?: "audio" | "video" | "all") => Promise<void>;
    isAnalyzingVideo?: boolean;
}

type TabType = "edit" | "video" | "sound" | "info";

const CAMERA_MOTIONS = [
    { value: "static", label: "静止", icon: "□" },
    { value: "zoom_in", label: "推进", icon: "⊕" },
    { value: "zoom_out", label: "拉远", icon: "⊖" },
    { value: "pan_left", label: "左移", icon: "←" },
    { value: "pan_right", label: "右移", icon: "→" },
    { value: "shake", label: "震动", icon: "≋" },
];

const TRANSITIONS_CONFIG = [
    { value: "cut", label: "直切" },
    { value: "fade", label: "淡入" },
    { value: "dissolve", label: "溶解" },
    { value: "wipe", label: "划变" },
];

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

    onPanelChange,
    onSavePanel,
    hasUnsavedChanges,
    isSaving,
    onApprove,
    isApproving = false,
    videoConfig,
    onVideoConfigChange,
    onSmartVideoAdjust,
    isAnalyzingVideo = false,
}: PanelDetailTabsProps) {
    const [activeTab, setActiveTab] = useState<TabType>("edit");
    const [isBatchGenerating, setIsBatchGenerating] = useState(false);

    const hasImage = !!panel.imageUrl;
    const hasAudio = !!panel.audioUrl;
    const hasVideo = !!panel.videoUrl;
    const statusLabel = PANEL_STATUS_LABELS[panel.status] ?? panel.status;
    const statusStyle = PANEL_STATUS_STYLES[panel.status] ?? "bg-muted text-muted-foreground border-muted";

    const { generateForProject, isGenerating: isSunoGenerating } = useSunoGeneration({
        projectId: panel.projectId,
        onSuccess: () => {
            setIsBatchGenerating(false);
        },
        onError: () => {
            setIsBatchGenerating(false);
        },
    });

    const handleBatchGenerate = async () => {
        setIsBatchGenerating(true);
        try {
            await generateForProject({ generateBGM: true, generateSFX: true });
        } catch (err) {
            console.error("Failed to batch generate audio:", err);
        }
    };

    // Helper: Check if panel can be manually approved
    const canManuallyApprove = panel.status === "REJECTED" && hasImage && !!onApprove;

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
                                <span className={cn("h-1.5 w-1.5 rounded-full", hasVideo ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                                视频
                            </div>
                        </div>
                        <span className={cn("text-[10px] font-medium px-2 py-0.5 rounded-full border shrink-0", statusStyle)}>
                            {statusLabel}
                        </span>
                    </div>
                </div>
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
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-3">
                        {!hasImage ? (
                            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-2">
                                <div className="bg-muted p-2.5 rounded-full">
                                    <VideoIcon className="h-5 w-5 opacity-50" />
                                </div>
                                <p className="text-xs">请先生成漫画图片</p>
                            </div>
                        ) : (
                            <>
                                {/* AI Director */}
                                {onSmartVideoAdjust && (
                                    <div className="p-2.5 rounded-lg bg-gradient-to-r from-purple-500/10 to-blue-500/10 border border-purple-500/10 space-y-1.5">
                                        <div className="flex items-center gap-1.5">
                                            <Wand2 className="h-3.5 w-3.5 text-purple-500" />
                                            <span className="text-xs font-medium text-purple-700">AI导演</span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-1.5">
                                            <Button
                                                onClick={() => onSmartVideoAdjust("all")}
                                                disabled={isAnalyzingVideo}
                                                variant="ghost"
                                                className="col-span-2 bg-background/50 hover:bg-background border border-purple-500/20 text-purple-600 hover:text-purple-700 h-7 text-xs"
                                            >
                                                {isAnalyzingVideo ? (
                                                    <>
                                                        <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                                                        分析中...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Wand2 className="h-3 w-3 mr-2" />
                                                        全部参数
                                                    </>
                                                )}
                                            </Button>
                                            <Button
                                                onClick={() => onSmartVideoAdjust("video")}
                                                disabled={isAnalyzingVideo}
                                                variant="ghost"
                                                size="sm"
                                                className="bg-background/50 hover:bg-background border border-purple-500/20 text-purple-600 hover:text-purple-700 h-7 px-2 text-xs"
                                            >
                                                视频
                                            </Button>
                                            <Button
                                                onClick={() => onSmartVideoAdjust("audio")}
                                                disabled={isAnalyzingVideo}
                                                variant="ghost"
                                                size="sm"
                                                className="bg-background/50 hover:bg-background border border-purple-500/20 text-purple-600 hover:text-purple-700 h-7 px-2 text-xs"
                                            >
                                                音频
                                            </Button>
                                        </div>
                                        <p className="text-[10px] text-muted-foreground/60 text-center">
                                            AI分析画面和对话，智能规划时长、运镜、转场、音效等参数
                                        </p>
                                    </div>
                                )}

                                {/* Duration Slider */}
                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="p-1 bg-primary/10 rounded-md">
                                                <Clock className="h-3.5 w-3.5 text-primary" />
                                            </div>
                                            <span className="text-sm font-medium">视频时长</span>
                                        </div>
                                        <span className="text-sm font-bold font-mono bg-muted px-2 py-0.5 rounded text-foreground">
                                            {videoConfig?.duration || 5}s
                                        </span>
                                    </div>
                                    <Slider
                                        min={1}
                                        max={10}
                                        step={0.5}
                                        value={[videoConfig?.duration || 5]}
                                        onValueChange={(vals: number[]) => onVideoConfigChange?.("duration", vals[0])}
                                        className="py-1.5"
                                    />
                                    <div className="flex justify-between text-[10px] text-muted-foreground px-1">
                                        <span>1s</span>
                                        <span>5s</span>
                                        <span>10s</span>
                                    </div>
                                </div>

                                <Separator />

                                {/* Advanced Configs */}
                                <Accordion type="multiple" defaultValue={["motion", "transition"]} className="space-y-1.5">
                                    <AccordionItem value="motion" className="border-none">
                                        <AccordionTrigger className="hover:no-underline py-1.5">
                                            <div className="flex items-center gap-1.5">
                                                <div className="p-1 bg-blue-500/10 rounded-md">
                                                    <Video className="h-3.5 w-3.5 text-blue-500" />
                                                </div>
                                                <span className="text-sm font-medium">镜头运动</span>
                                            </div>
                                        </AccordionTrigger>
                                        <AccordionContent className="pt-1.5">
                                            <div className="grid grid-cols-3 gap-2">
                                                {CAMERA_MOTIONS.map((motion) => (
                                                    <button
                                                        key={motion.value}
                                                        onClick={() => onVideoConfigChange?.("cameraMotion", motion.value)}
                                                        className={cn(
                                                            "flex flex-col items-center justify-center p-1.5 rounded-lg border transition-all gap-0.5",
                                                            videoConfig?.cameraMotion === motion.value
                                                                ? "bg-primary/5 border-primary text-primary"
                                                                : "bg-card hover:bg-muted/50 border-input text-muted-foreground hover:text-foreground"
                                                        )}
                                                    >
                                                        <span className="text-sm leading-none">{motion.icon}</span>
                                                        <span className="text-[10px] font-medium">{motion.label}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        </AccordionContent>
                                    </AccordionItem>

                                    <AccordionItem value="transition" className="border-none">
                                        <AccordionTrigger className="hover:no-underline py-1.5">
                                            <div className="flex items-center gap-1.5">
                                                <div className="p-1 bg-green-500/10 rounded-md">
                                                    <Layers className="h-3.5 w-3.5 text-green-500" />
                                                </div>
                                                <span className="text-sm font-medium">转场效果</span>
                                            </div>
                                        </AccordionTrigger>
                                        <AccordionContent className="pt-1.5">
                                            <div className="grid grid-cols-4 gap-2">
                                                {TRANSITIONS_CONFIG.map((trans) => (
                                                    <button
                                                        key={trans.value}
                                                        onClick={() => onVideoConfigChange?.("transitionType", trans.value)}
                                                        className={cn(
                                                            "py-1 rounded-md text-[10px] font-medium transition-all border",
                                                            videoConfig?.transitionType === trans.value
                                                                ? "bg-primary/5 border-primary text-primary"
                                                                : "bg-card hover:bg-muted/50 border-input text-muted-foreground hover:text-foreground"
                                                        )}
                                                    >
                                                        {trans.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </AccordionContent>
                                    </AccordionItem>
                                </Accordion>
                            </>
                        )}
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
                                <Card className="border-none shadow-none bg-muted/20">
                                    <CardContent className="p-2.5 flex items-start gap-2">
                                        <Zap className="h-4 w-4 text-yellow-500 shrink-0 mt-0.5" />
                                        <div>
                                            <h4 className="text-sm font-medium mb-1">自动配音</h4>
                                            <p className="text-xs text-muted-foreground leading-relaxed">
                                                系统将根据对话内容和角色设定自动生成语音。
                                                <br />
                                                <span className="opacity-70">如需调整音色，请前往角色管理页面。</span>
                                            </p>
                                        </div>
                                    </CardContent>
                                </Card>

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
                                            onClick={handleBatchGenerate}
                                            disabled={isBatchGenerating || isSunoGenerating}
                                            size="sm"
                                            variant="outline"
                                            className="h-6.5 px-2 text-[11px] gap-1.5"
                                            title="批量生成所有分镜的 BGM 和 SFX"
                                        >
                                            {isBatchGenerating || isSunoGenerating ? (
                                                <>
                                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                                    生成中...
                                                </>
                                            ) : (
                                                <>
                                                    <Zap className="h-2.5 w-2.5" />
                                                    批量生成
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
