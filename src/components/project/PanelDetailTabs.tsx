"use client";

import { useState } from "react";
import { Button, Card, CardContent, Textarea, Badge, ConfirmDialog } from "@/components/ui";
import {
    Edit2, Camera, MessageCircle, Loader2, Save, RotateCcw,
    Music, Video, Clock, Zap, Wand2, Info, CheckCircle2, XCircle, AlertCircle, Trash2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CAMERA_TYPES, EMOTIONS, PANEL_STATUS_CONFIG } from "@/lib/constants";
import type { Panel, Character, SoundDesignSpec } from "@/types/project";
import { SoundEffectEditor } from "./SoundEffectEditor";
import { BGMPlanEditor } from "./BGMPlanEditor";
import { parseSoundDesignSpec, serializeSoundDesignSpec, BGM_MOODS } from "@/lib/soundDesign";
import { Volume2 } from "lucide-react";

interface PanelDetailTabsProps {
    panel: Panel;
    comicMode?: string;
    characters?: Character[]; // For sound design
    // Edit
    onPanelChange: (field: string, value: string) => void;
    onSavePanel: () => Promise<void>;
    hasUnsavedChanges: boolean;
    isSaving: boolean;
    // Generate
    onRegenerate: () => void;
    isRegenerating: boolean;
    // Manual approval
    onApprove?: () => Promise<void>;
    isApproving?: boolean;
    // Audio/Video
    onGenerateAudio?: () => Promise<void>;
    onGenerateVideo?: () => Promise<void>;
    isGeneratingAudio?: boolean;
    isGeneratingVideo?: boolean;
    // Video config
    videoConfig?: {
        duration: number;
        cameraMotion: string;
        transitionType: string;
        bgmMood: string;
    };
    onVideoConfigChange?: (field: string, value: string | number) => void;
    // Delete
    onDelete?: () => Promise<void>;
    isDeleting?: boolean;
    // Smart video adjust
    onSmartVideoAdjust?: () => Promise<void>;
    isAnalyzingVideo?: boolean;
}

type TabType = "edit" | "media" | "video" | "sound" | "info";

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

export function PanelDetailTabs({
    panel,
    characters = [],
    onPanelChange,
    onSavePanel,
    hasUnsavedChanges,
    isSaving,
    onRegenerate,
    isRegenerating,
    onApprove,
    isApproving = false,
    onGenerateAudio,
    onGenerateVideo,
    isGeneratingAudio = false,
    isGeneratingVideo = false,
    videoConfig,
    onVideoConfigChange,
    onDelete,
    isDeleting = false,
    onSmartVideoAdjust,
    isAnalyzingVideo = false,
}: PanelDetailTabsProps) {
    const [activeTab, setActiveTab] = useState<TabType>("edit");
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);

    const hasImage = !!(panel.imageUrl || panel.cleanImageUrl || panel.comicImageUrl);
    const hasAudio = !!panel.audioUrl;
    const hasVideo = !!panel.videoUrl;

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
        { id: "media", label: "媒体", icon: Music },
        { id: "video", label: "视频", icon: Video },
        { id: "sound", label: "声音设计", icon: Volume2 },
        { id: "info", label: "信息", icon: Info },
    ];

    return (
        <div className="flex flex-col h-full">
            {/* Tab bar */}
            <div className="flex border-b px-2">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                            "flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium transition-colors relative",
                            activeTab === tab.id
                                ? "text-primary"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                    >
                        <tab.icon className="h-4 w-4" />
                        {tab.label}
                        {activeTab === tab.id && (
                            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
                        )}
                    </button>
                ))}
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto p-4">
                {activeTab === "edit" && (
                    <div className="space-y-4">
                        {/* Action description - compact */}
                        <div>
                            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1.5">
                                <Camera className="h-3 w-3" />
                                动作描述
                            </label>
                            <Textarea
                                value={panel.action || ""}
                                onChange={(e) => onPanelChange("action", e.target.value)}
                                placeholder="描述画面内容..."
                                className="min-h-[60px] text-sm resize-none bg-muted/30 focus:bg-background transition-colors"
                            />
                        </div>

                        {/* Camera Type - Visual Button Grid */}
                        <div>
                            <label className="text-xs font-medium text-muted-foreground mb-2 block">
                                镜头类型
                            </label>
                            <div className="grid grid-cols-3 gap-1.5">
                                {CAMERA_TYPES.map((type) => (
                                    <button
                                        key={type.value}
                                        onClick={() => onPanelChange("cameraType", type.value)}
                                        className={cn(
                                            "py-2 px-2 rounded-lg text-xs font-medium transition-all border",
                                            panel.cameraType === type.value
                                                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                                : "bg-muted/30 hover:bg-muted border-transparent hover:border-muted-foreground/20"
                                        )}
                                    >
                                        {type.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Emotion - Colorful Tag Selector */}
                        <div>
                            <label className="text-xs font-medium text-muted-foreground mb-2 block">
                                情感表达
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                                {EMOTIONS.map((emotion, idx) => {
                                    const colors = [
                                        "bg-red-500", "bg-orange-500", "bg-yellow-500",
                                        "bg-green-500", "bg-blue-500", "bg-purple-500",
                                        "bg-pink-500", "bg-slate-500"
                                    ];
                                    const color = colors[idx % colors.length];
                                    const isSelected = panel.emotion === emotion.value;
                                    return (
                                        <button
                                            key={emotion.value}
                                            onClick={() => onPanelChange("emotion", emotion.value)}
                                            className={cn(
                                                "flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-all",
                                                isSelected
                                                    ? `${color} text-white shadow-sm`
                                                    : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground"
                                            )}
                                        >
                                            <span className={cn(
                                                "h-2 w-2 rounded-full",
                                                isSelected ? "bg-white/50" : color
                                            )} />
                                            {emotion.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Dialogue */}
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                                    <MessageCircle className="h-3 w-3" />
                                    对话
                                </label>
                                {(panel.dialogue?.length || 0) > 0 && (
                                    <span className="text-[10px] text-muted-foreground">
                                        {panel.dialogue?.length || 0} 字
                                    </span>
                                )}
                            </div>
                            <Textarea
                                value={panel.dialogue || ""}
                                onChange={(e) => onPanelChange("dialogue", e.target.value)}
                                placeholder="添加角色对话..."
                                className="min-h-[50px] text-sm resize-none bg-muted/30 focus:bg-background transition-colors"
                            />
                        </div>

                        {/* Narration */}
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                                    <MessageCircle className="h-3 w-3" />
                                    旁白
                                </label>
                                {(panel.narration?.length || 0) > 0 && (
                                    <span className="text-[10px] text-muted-foreground">
                                        {panel.narration?.length || 0} 字
                                    </span>
                                )}
                            </div>
                            <Textarea
                                value={panel.narration || ""}
                                onChange={(e) => onPanelChange("narration", e.target.value)}
                                placeholder="添加旁白/解说..."
                                className="min-h-[50px] text-sm resize-none bg-muted/30 focus:bg-background transition-colors"
                            />
                        </div>

                        {/* Action Buttons - Fixed at bottom */}
                        <div className="flex gap-2 pt-2 border-t">
                            <Button
                                onClick={onRegenerate}
                                disabled={isRegenerating || !hasImage}
                                variant="outline"
                                size="sm"
                                className="flex-1"
                            >
                                <span className="inline-flex items-center">
                                    {isRegenerating ? (
                                        <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                    ) : (
                                        <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                                    )}
                                </span>
                                重新生成
                            </Button>
                            {onDelete && (
                                <Button
                                    onClick={() => setShowDeleteDialog(true)}
                                    disabled={isDeleting}
                                    variant="outline"
                                    size="sm"
                                    className="text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                            )}
                        </div>

                        {/* Save indicator - only show when has changes */}
                        {hasUnsavedChanges && (
                            <Button
                                onClick={onSavePanel}
                                disabled={isSaving}
                                size="sm"
                                className="w-full bg-green-600 hover:bg-green-700 text-white"
                            >
                                <span className="inline-flex items-center">
                                    {isSaving ? (
                                        <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                    ) : (
                                        <Save className="h-3.5 w-3.5 mr-1.5" />
                                    )}
                                </span>
                                保存更改
                            </Button>
                        )}
                    </div>
                )}

                {/* Delete confirmation dialog */}
                {onDelete && (
                    <ConfirmDialog
                        open={showDeleteDialog}
                        onClose={() => setShowDeleteDialog(false)}
                        onConfirm={async () => {
                            await onDelete();
                            setShowDeleteDialog(false);
                        }}
                        title="删除分镜"
                        message={`确定要删除分镜 #${panel.order} 吗？此操作无法撤销。`}
                        confirmText="删除"
                        cancelText="取消"
                        variant="destructive"
                        isLoading={isDeleting}
                    />
                )}

                {activeTab === "media" && (
                    <div className="space-y-4">
                        {!hasImage ? (
                            <div className="text-center py-8 text-muted-foreground">
                                <p className="text-sm">请先生成漫画图片</p>
                            </div>
                        ) : (
                            <>
                                {/* Audio section */}
                                <Card className="border shadow-sm">
                                    <CardContent className="p-4">
                                        <div className="flex items-center justify-between mb-3">
                                            <div className="flex items-center gap-2">
                                                <Music className="h-4 w-4 text-purple-500" />
                                                <span className="font-medium text-sm">配音</span>
                                            </div>
                                            {hasAudio && (
                                                <Badge variant="secondary" className="bg-purple-500/10 text-purple-600">
                                                    已生成
                                                </Badge>
                                            )}
                                        </div>

                                        {hasAudio && panel.audioUrl && (
                                            <audio
                                                src={panel.audioUrl}
                                                controls
                                                className="w-full h-8 mb-3"
                                            />
                                        )}

                                        <Button
                                            onClick={onGenerateAudio}
                                            disabled={isGeneratingAudio || !panel.dialogue}
                                            variant={hasAudio ? "outline" : "default"}
                                            size="sm"
                                            className="w-full"
                                        >
                                            <span className="inline-flex items-center">
                                                {isGeneratingAudio ? (
                                                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                                ) : (
                                                    <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                                                )}
                                            </span>
                                            {hasAudio ? "重新生成" : "生成配音"}
                                        </Button>
                                        {!panel.dialogue && !panel.narration && (
                                            <p className="text-xs text-muted-foreground mt-2">
                                                需要添加对话或旁白才能生成配音
                                            </p>
                                        )}
                                    </CardContent>
                                </Card>

                                {/* Video section */}
                                <Card className="border shadow-sm">
                                    <CardContent className="p-4">
                                        <div className="flex items-center justify-between mb-3">
                                            <div className="flex items-center gap-2">
                                                <Video className="h-4 w-4 text-green-500" />
                                                <span className="font-medium text-sm">动效视频</span>
                                            </div>
                                            {hasVideo && (
                                                <Badge variant="secondary" className="bg-green-500/10 text-green-600">
                                                    已生成
                                                </Badge>
                                            )}
                                        </div>

                                        {hasVideo && panel.videoUrl && (
                                            <video
                                                src={panel.videoUrl}
                                                controls
                                                className="w-full rounded-lg mb-3"
                                            />
                                        )}

                                        <Button
                                            onClick={onGenerateVideo}
                                            disabled={isGeneratingVideo}
                                            variant={hasVideo ? "outline" : "default"}
                                            size="sm"
                                            className="w-full"
                                        >
                                            <span className="inline-flex items-center">
                                                {isGeneratingVideo ? (
                                                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                                ) : (
                                                    <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                                                )}
                                            </span>
                                            {hasVideo ? "重新生成" : "生成视频"}
                                        </Button>
                                    </CardContent>
                                </Card>
                            </>
                        )}
                    </div>
                )}

                {activeTab === "video" && (
                    <div className="space-y-4">
                        {!hasImage ? (
                            <div className="text-center py-8 text-muted-foreground">
                                <p className="text-sm">请先生成漫画图片</p>
                            </div>
                        ) : (
                            <>
                                {/* Smart Adjust Button */}
                                {onSmartVideoAdjust && (
                                    <div className="mb-4 pb-4 border-b">
                                        <Button
                                            onClick={onSmartVideoAdjust}
                                            disabled={isAnalyzingVideo}
                                            variant="default"
                                            size="sm"
                                            className="w-full bg-primary hover:bg-primary/90"
                                        >
                                            {isAnalyzingVideo ? (
                                                <>
                                                    <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                                                    智能分析中...
                                                </>
                                            ) : (
                                                <>
                                                    <Wand2 className="h-3.5 w-3.5 mr-2" />
                                                    智能调整所有分镜参数
                                                </>
                                            )}
                                        </Button>
                                        <p className="text-[10px] text-muted-foreground mt-1.5 text-center">
                                            AI 将分析所有分镜并智能优化视频参数
                                        </p>
                                    </div>
                                )}

                                {/* Duration */}
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                                            <Clock className="h-3 w-3" />
                                            时长
                                        </label>
                                        <span className="text-sm font-bold text-primary">
                                            {videoConfig?.duration || 5}s
                                        </span>
                                    </div>
                                    <input
                                        type="range"
                                        min="1"
                                        max="10"
                                        step="0.5"
                                        value={videoConfig?.duration || 5}
                                        onChange={(e) => onVideoConfigChange?.("duration", parseFloat(e.target.value))}
                                        className="w-full accent-primary"
                                    />
                                </div>

                                {/* Camera motion */}
                                <div>
                                    <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-2">
                                        <Camera className="h-3 w-3" />
                                        镜头运动
                                    </label>
                                    <div className="grid grid-cols-3 gap-1.5">
                                        {CAMERA_MOTIONS.map((motion) => (
                                            <button
                                                key={motion.value}
                                                onClick={() => onVideoConfigChange?.("cameraMotion", motion.value)}
                                                className={cn(
                                                    "flex flex-col items-center gap-0.5 p-2 rounded-lg text-xs transition-all",
                                                    videoConfig?.cameraMotion === motion.value
                                                        ? "bg-primary text-primary-foreground"
                                                        : "bg-muted/50 hover:bg-muted"
                                                )}
                                            >
                                                <span className="text-base">{motion.icon}</span>
                                                <span>{motion.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Transition */}
                                <div>
                                    <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-2">
                                        <Zap className="h-3 w-3" />
                                        转场效果
                                    </label>
                                    <div className="grid grid-cols-4 gap-1.5">
                                        {TRANSITIONS_CONFIG.map((trans) => (
                                            <button
                                                key={trans.value}
                                                onClick={() => onVideoConfigChange?.("transitionType", trans.value)}
                                                className={cn(
                                                    "py-1.5 px-2 rounded-lg text-xs font-medium transition-all",
                                                    videoConfig?.transitionType === trans.value
                                                        ? "bg-primary text-primary-foreground"
                                                        : "bg-muted/50 hover:bg-muted"
                                                )}
                                            >
                                                {trans.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* BGM Mood */}
                                <div>
                                    <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-2">
                                        <Music className="h-3 w-3" />
                                        BGM 氛围
                                    </label>
                                    <div className="flex flex-wrap gap-1.5">
                                        {BGM_MOODS.map((mood) => (
                                            <button
                                                key={mood.value}
                                                onClick={() => onVideoConfigChange?.("bgmMood", mood.value)}
                                                className={cn(
                                                    "flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-all",
                                                    videoConfig?.bgmMood === mood.value
                                                        ? `${mood.color} text-white`
                                                        : "bg-muted/50 hover:bg-muted"
                                                )}
                                            >
                                                <span className={cn("h-1.5 w-1.5 rounded-full", mood.color)} />
                                                {mood.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                )}

                {activeTab === "sound" && (
                    <div className="space-y-4">
                        {!hasImage ? (
                            <div className="text-center py-8 text-muted-foreground">
                                <p className="text-sm">请先生成漫画图片</p>
                            </div>
                        ) : (
                            <>
                                {/* Sound Effect Editor */}
                                <Card className="border shadow-sm">
                                    <CardContent className="p-4">
                                        <SoundEffectEditor
                                            soundEffects={soundDesignSpec.soundEffects || []}
                                            videoDuration={videoConfig?.duration || panel.videoDuration || 5.0}
                                            onChange={(effects) => {
                                                handleSoundDesignChange({
                                                    ...soundDesignSpec,
                                                    soundEffects: effects,
                                                });
                                            }}
                                        />
                                    </CardContent>
                                </Card>

                                {/* BGM Plan Editor */}
                                <Card className="border shadow-sm">
                                    <CardContent className="p-4">
                                        <BGMPlanEditor
                                            bgm={soundDesignSpec.bgm}
                                            videoDuration={videoConfig?.duration || panel.videoDuration || 5.0}
                                            onChange={(bgm) => {
                                                handleSoundDesignChange({
                                                    ...soundDesignSpec,
                                                    bgm: bgm || undefined,
                                                });
                                            }}
                                        />
                                    </CardContent>
                                </Card>

                                {/* Voice Line Info (read-only for now) */}
                                {soundDesignSpec.voiceLine && (
                                    <Card className="border shadow-sm">
                                        <CardContent className="p-4">
                                            <label className="text-xs font-medium text-muted-foreground mb-2 block">
                                                角色音线
                                            </label>
                                            {soundDesignSpec.voiceLine.characterId && (
                                                <div className="text-sm">
                                                    {characters.find(c => c.id === soundDesignSpec.voiceLine?.characterId)?.name || "未知角色"}
                                                </div>
                                            )}
                                            {soundDesignSpec.voiceLine.emotionOverride && (
                                                <div className="text-xs text-muted-foreground mt-1">
                                                    情绪覆盖: {soundDesignSpec.voiceLine.emotionOverride}
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>
                                )}
                            </>
                        )}
                    </div>
                )}

                {activeTab === "info" && (
                    <div className="space-y-4">
                        {/* Status */}
                        <Card className="border shadow-sm">
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between mb-3">
                                    <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                                        <Info className="h-3 w-3" />
                                        状态
                                    </label>
                                    <Badge
                                        variant="secondary"
                                        className={cn(
                                            PANEL_STATUS_CONFIG[panel.status]?.color || "bg-gray-400",
                                            "text-white"
                                        )}
                                    >
                                        {PANEL_STATUS_CONFIG[panel.status]?.label || panel.status}
                                    </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {panel.status === "PENDING" && "等待生成"}
                                    {panel.status === "GENERATING" && "正在生成中"}
                                    {panel.status === "CHECKING" && "一致性检测中"}
                                    {panel.status === "APPROVED" && "已通过一致性检测"}
                                    {panel.status === "REJECTED" && "未通过一致性检测，需要重试"}
                                    {panel.status === "FAILED" && "图片生成失败，请查看错误信息并重试"}
                                </p>
                                {(panel.status === "FAILED" || panel.status === "REJECTED" || (panel.status === "APPROVED" && panel.errorMessage?.includes("一致性"))) && panel.errorMessage && (
                                    <div className={cn(
                                        "mt-2 p-3 rounded-md border",
                                        panel.status === "FAILED"
                                            ? "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
                                            : panel.status === "REJECTED"
                                                ? "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800"
                                                : "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800"
                                    )}>
                                        <p className={cn(
                                            "text-xs font-medium mb-1",
                                            panel.status === "FAILED"
                                                ? "text-red-800 dark:text-red-200"
                                                : panel.status === "REJECTED"
                                                    ? "text-yellow-800 dark:text-yellow-200"
                                                    : "text-green-800 dark:text-green-200"
                                        )}>
                                            {panel.status === "FAILED" ? "错误信息：" : (panel.status === "REJECTED" ? "未通过原因：" : "一致性检测信息：")}
                                        </p>
                                        <p className={cn(
                                            "text-xs",
                                            panel.status === "FAILED"
                                                ? "text-red-700 dark:text-red-300"
                                                : panel.status === "REJECTED"
                                                    ? "text-yellow-700 dark:text-yellow-300"
                                                    : "text-green-700 dark:text-green-300"
                                        )}>
                                            {panel.errorMessage}
                                        </p>
                                    </div>
                                )}
                                {/* Manual Approval Button - Only show for REJECTED panels with images */}
                                {canManuallyApprove && (
                                    <div className="mt-3 pt-3 border-t">
                                        <Button
                                            onClick={onApprove}
                                            disabled={isApproving}
                                            variant="default"
                                            size="sm"
                                            className="w-full bg-green-600 hover:bg-green-700 text-white"
                                        >
                                            {isApproving ? (
                                                <>
                                                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                                    批准中...
                                                </>
                                            ) : (
                                                <>
                                                    <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                                                    手动批准通过
                                                </>
                                            )}
                                        </Button>
                                        <p className="text-[10px] text-muted-foreground mt-1.5 text-center">
                                            手动批准将忽略一致性检查结果
                                        </p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Generation History */}
                        {panel.generations && panel.generations.length > 0 && (
                            <Card className="border shadow-sm">
                                <CardContent className="p-4">
                                    <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-3">
                                        <Wand2 className="h-3 w-3" />
                                        生成历史 ({panel.generations.length} 次尝试)
                                    </label>
                                    <div className="space-y-2 max-h-[300px] overflow-y-auto">
                                        {panel.generations.map((gen) => (
                                            <div
                                                key={gen.id}
                                                className="flex items-center gap-2 p-2 rounded border bg-muted/30"
                                            >
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className="text-xs font-mono text-muted-foreground">
                                                            尝试 #{gen.attemptNumber}
                                                        </span>
                                                        <Badge
                                                            variant="secondary"
                                                            className={cn(
                                                                "text-xs",
                                                                gen.status === "SUCCESS" && "bg-green-500/10 text-green-600",
                                                                gen.status === "FAILED" && "bg-red-500/10 text-red-600",
                                                                gen.status === "RETRY" && "bg-yellow-500/10 text-yellow-600"
                                                            )}
                                                        >
                                                            {gen.status === "SUCCESS" && <CheckCircle2 className="h-3 w-3 mr-1" />}
                                                            {gen.status === "FAILED" && <XCircle className="h-3 w-3 mr-1" />}
                                                            {gen.status === "RETRY" && <AlertCircle className="h-3 w-3 mr-1" />}
                                                            {gen.status}
                                                        </Badge>
                                                    </div>
                                                    {typeof gen.similarityScore === 'number' && (
                                                        <div className="text-xs text-muted-foreground">
                                                            相似度: {(gen.similarityScore * 100).toFixed(1)}%
                                                        </div>
                                                    )}
                                                    {gen.errorMessage && (
                                                        <div className="text-xs text-red-600 mt-1">
                                                            {gen.errorMessage}
                                                        </div>
                                                    )}
                                                    <div className="text-xs text-muted-foreground mt-1">
                                                        {new Date(gen.createdAt).toLocaleString("zh-CN")}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Metadata */}
                        <Card className="border shadow-sm">
                            <CardContent className="p-4">
                                <label className="text-xs font-medium text-muted-foreground mb-3 block">
                                    元数据
                                </label>
                                <div className="space-y-2 text-xs">
                                    {panel.createdAt && (
                                        <div className="flex justify-between">
                                            <span className="text-muted-foreground">创建时间:</span>
                                            <span>{new Date(panel.createdAt).toLocaleString("zh-CN")}</span>
                                        </div>
                                    )}
                                    {panel.updatedAt && (
                                        <div className="flex justify-between">
                                            <span className="text-muted-foreground">更新时间:</span>
                                            <span>{new Date(panel.updatedAt).toLocaleString("zh-CN")}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">分镜编号:</span>
                                        <span className="font-mono">#{panel.order}</span>
                                    </div>
                                    {panel.previousPanelId && (
                                        <div className="flex justify-between">
                                            <span className="text-muted-foreground">前一分镜:</span>
                                            <span className="font-mono text-xs">{panel.previousPanelId.slice(0, 8)}...</span>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>
        </div>
    );
}
