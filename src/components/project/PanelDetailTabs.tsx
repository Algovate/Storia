"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Edit2, Music, Video, Info } from "lucide-react";
import { Volume2 } from "lucide-react";
import type { Panel, Character, SoundDesignSpec } from "@/types/project";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "@/lib/soundDesign";

// Sub-components
import { EditTab } from "./panel-detail/EditTab";
import { MediaTab } from "./panel-detail/MediaTab";
import { InfoTab } from "./panel-detail/InfoTab";

// Existing components (not yet refactored)
import { SoundEffectEditor } from "./SoundEffectEditor";
import { BGMPlanEditor } from "./BGMPlanEditor";
import { Button, Card, CardContent } from "@/components/ui";
import { Clock, Loader2, Wand2, Zap } from "lucide-react";
import { BGM_MOODS } from "@/lib/soundDesign";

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
    // characters prop kept for API compatibility but not used in this component
    characters: _characters = [],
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
                    <EditTab
                        panel={panel}
                        onPanelChange={onPanelChange}
                        onSavePanel={onSavePanel}
                        hasUnsavedChanges={hasUnsavedChanges}
                        isSaving={isSaving}
                        onRegenerate={onRegenerate}
                        isRegenerating={isRegenerating}
                        onDelete={onDelete}
                        isDeleting={isDeleting}
                        hasImage={hasImage}
                    />
                )}

                {activeTab === "media" && (
                    <MediaTab
                        panel={panel}
                        hasImage={hasImage}
                        hasAudio={hasAudio}
                        hasVideo={hasVideo}
                        onGenerateAudio={onGenerateAudio}
                        onGenerateVideo={onGenerateVideo}
                        isGeneratingAudio={isGeneratingAudio}
                        isGeneratingVideo={isGeneratingVideo}
                    />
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
                                    <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                                        <span>1s</span>
                                        <span>10s</span>
                                    </div>
                                </div>

                                {/* Camera Motion */}
                                <div>
                                    <label className="text-xs font-medium text-muted-foreground mb-2 block">
                                        镜头运动
                                    </label>
                                    <div className="grid grid-cols-3 gap-1.5">
                                        {CAMERA_MOTIONS.map((motion) => (
                                            <button
                                                key={motion.value}
                                                onClick={() => onVideoConfigChange?.("cameraMotion", motion.value)}
                                                className={cn(
                                                    "py-2 px-2 rounded-lg text-xs font-medium transition-all border flex items-center justify-center gap-1",
                                                    videoConfig?.cameraMotion === motion.value
                                                        ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                                        : "bg-muted/30 hover:bg-muted border-transparent hover:border-muted-foreground/20"
                                                )}
                                            >
                                                <span>{motion.icon}</span>
                                                {motion.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Transition */}
                                <div>
                                    <label className="text-xs font-medium text-muted-foreground mb-2 block">
                                        转场效果
                                    </label>
                                    <div className="grid grid-cols-4 gap-1.5">
                                        {TRANSITIONS_CONFIG.map((trans) => (
                                            <button
                                                key={trans.value}
                                                onClick={() => onVideoConfigChange?.("transitionType", trans.value)}
                                                className={cn(
                                                    "py-2 px-2 rounded-lg text-xs font-medium transition-all border",
                                                    videoConfig?.transitionType === trans.value
                                                        ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                                        : "bg-muted/30 hover:bg-muted border-transparent hover:border-muted-foreground/20"
                                                )}
                                            >
                                                {trans.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* BGM Mood */}
                                <div>
                                    <label className="text-xs font-medium text-muted-foreground mb-2 block">
                                        背景音乐氛围
                                    </label>
                                    <div className="flex flex-wrap gap-1.5">
                                        {BGM_MOODS.map((mood) => (
                                            <button
                                                key={mood.value}
                                                onClick={() => onVideoConfigChange?.("bgmMood", mood.value)}
                                                className={cn(
                                                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-all",
                                                    videoConfig?.bgmMood === mood.value
                                                        ? `${mood.color} text-white shadow-sm`
                                                        : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground"
                                                )}
                                            >
                                                <span className={cn(
                                                    "h-2 w-2 rounded-full",
                                                    videoConfig?.bgmMood === mood.value ? "bg-white/50" : mood.color
                                                )} />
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
                                {/* Voice Config Info */}
                                <Card className="border shadow-sm">
                                    <CardContent className="p-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Zap className="h-4 w-4 text-yellow-500" />
                                            <span className="font-medium text-sm">语音配置</span>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            语音将根据分镜的对话和情感自动生成。如需自定义语音参数，请进入角色管理页面设置。
                                        </p>
                                    </CardContent>
                                </Card>

                                {/* Sound Effects */}
                                <Card className="border shadow-sm">
                                    <CardContent className="p-4">
                                        <SoundEffectEditor
                                            soundEffects={soundDesignSpec.soundEffects || []}
                                            videoDuration={videoConfig?.duration || 5}
                                            onChange={(effects) => {
                                                handleSoundDesignChange({
                                                    ...soundDesignSpec,
                                                    soundEffects: effects,
                                                });
                                            }}
                                        />
                                    </CardContent>
                                </Card>

                                {/* BGM Config */}
                                <Card className="border shadow-sm">
                                    <CardContent className="p-4">
                                        <BGMPlanEditor
                                            bgm={soundDesignSpec.bgm || null}
                                            videoDuration={videoConfig?.duration || 5}
                                            onChange={(bgm) => {
                                                handleSoundDesignChange({
                                                    ...soundDesignSpec,
                                                    bgm: bgm ?? undefined,
                                                });
                                            }}
                                        />
                                    </CardContent>
                                </Card>
                            </>
                        )}
                    </div>
                )}

                {activeTab === "info" && (
                    <InfoTab
                        panel={panel}
                        hasImage={hasImage}
                        canManuallyApprove={canManuallyApprove}
                        onApprove={onApprove}
                        isApproving={isApproving}
                    />
                )}
            </div>
        </div>
    );
}
