"use client";

import { useState } from "react";
import { Button, Card, CardContent, Textarea, Badge } from "@/components/ui";
import {
    Edit2, Camera, MessageCircle, Loader2, Save, RotateCcw,
    Music, Video, Clock, Zap, Wand2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/constants";
import type { Panel } from "@/types/project";

interface PanelDetailTabsProps {
    panel: Panel;
    comicMode?: string;
    // Edit
    onPanelChange: (field: string, value: string) => void;
    onSavePanel: () => Promise<void>;
    hasUnsavedChanges: boolean;
    isSaving: boolean;
    // Generate
    onRegenerate: () => void;
    isRegenerating: boolean;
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
}

type TabType = "edit" | "media" | "video";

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

const BGM_MOODS = [
    { value: "tense", label: "紧张", color: "bg-red-500" },
    { value: "epic", label: "史诗", color: "bg-orange-500" },
    { value: "calm", label: "平静", color: "bg-blue-500" },
    { value: "sad", label: "悲伤", color: "bg-purple-500" },
    { value: "mysterious", label: "神秘", color: "bg-slate-500" },
];

export function PanelDetailTabs({
    panel,
    onPanelChange,
    onSavePanel,
    hasUnsavedChanges,
    isSaving,
    onRegenerate,
    isRegenerating,
    onGenerateAudio,
    onGenerateVideo,
    isGeneratingAudio = false,
    isGeneratingVideo = false,
    videoConfig,
    onVideoConfigChange,
}: PanelDetailTabsProps) {
    const [activeTab, setActiveTab] = useState<TabType>("edit");

    const hasImage = !!panel.imageUrl;
    const hasAudio = !!panel.audioUrl;
    const hasVideo = !!panel.videoUrl;

    const tabs: { id: TabType; label: string; icon: React.ElementType }[] = [
        { id: "edit", label: "编辑", icon: Edit2 },
        { id: "media", label: "媒体", icon: Music },
        { id: "video", label: "视频", icon: Video },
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
                        {/* Action */}
                        <div>
                            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1.5">
                                <Camera className="h-3 w-3" />
                                动作描述
                            </label>
                            <Textarea
                                value={panel.action || ""}
                                onChange={(e) => onPanelChange("action", e.target.value)}
                                placeholder="描述画面内容..."
                                className="min-h-[80px] text-sm resize-none"
                            />
                        </div>

                        {/* Camera & Emotion grid */}
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                                    镜头类型
                                </label>
                                <select
                                    value={panel.cameraType || ""}
                                    onChange={(e) => onPanelChange("cameraType", e.target.value)}
                                    className="w-full h-9 text-sm bg-background border border-input rounded-md px-2"
                                >
                                    <option value="">选择...</option>
                                    {CAMERA_TYPES.map((type) => (
                                        <option key={type.value} value={type.value}>
                                            {type.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                                    情感表达
                                </label>
                                <select
                                    value={panel.emotion || ""}
                                    onChange={(e) => onPanelChange("emotion", e.target.value)}
                                    className="w-full h-9 text-sm bg-background border border-input rounded-md px-2"
                                >
                                    <option value="">选择...</option>
                                    {EMOTIONS.map((emotion) => (
                                        <option key={emotion.value} value={emotion.value}>
                                            {emotion.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Dialogue */}
                        <div>
                            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1.5">
                                <MessageCircle className="h-3 w-3" />
                                对话/旁白
                            </label>
                            <Textarea
                                value={panel.dialogue || ""}
                                onChange={(e) => onPanelChange("dialogue", e.target.value)}
                                placeholder="添加对话或旁白..."
                                className="min-h-[60px] text-sm resize-none"
                            />
                        </div>

                        {/* Save / Regenerate */}
                        <div className="flex gap-2 pt-2">
                            {hasUnsavedChanges && (
                                <Button
                                    onClick={onSavePanel}
                                    disabled={isSaving}
                                    size="sm"
                                    className="flex-1"
                                >
                                    {isSaving ? (
                                        <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                    ) : (
                                        <Save className="h-3.5 w-3.5 mr-1.5" />
                                    )}
                                    保存
                                </Button>
                            )}
                            {hasImage && (
                                <Button
                                    onClick={onRegenerate}
                                    disabled={isRegenerating}
                                    variant="outline"
                                    size="sm"
                                    className="flex-1"
                                >
                                    {isRegenerating ? (
                                        <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                    ) : (
                                        <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                                    )}
                                    重新生成
                                </Button>
                            )}
                        </div>
                    </div>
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
                                            {isGeneratingAudio ? (
                                                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                            ) : (
                                                <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                                            )}
                                            {hasAudio ? "重新生成" : "生成配音"}
                                        </Button>
                                        {!panel.dialogue && (
                                            <p className="text-xs text-muted-foreground mt-2">
                                                需要添加对话/旁白才能生成配音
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
                                            {isGeneratingVideo ? (
                                                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                            ) : (
                                                <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                                            )}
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
            </div>
        </div>
    );
}
