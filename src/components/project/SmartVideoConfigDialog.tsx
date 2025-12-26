"use client";

import { useState } from "react";
import { Button, Card, CardContent, Badge } from "@/components/ui";
import { CheckCircle2, XCircle, Loader2, Wand2, Clock, Camera, Zap, Music } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Panel } from "@/types/project";

interface VideoDirectorConfig {
    panelId: string;
    duration: number;
    cameraMotion: string;
    transitionType: string;
    sfxSuggestions: string[];
    bgmMood: string;
    reasoning: string;
}

interface SmartVideoConfigDialogProps {
    isOpen: boolean;
    onClose: () => void;
    panels: Panel[];
    configs: VideoDirectorConfig[];
    onApply: (selectedPanelIds: Set<string>) => Promise<void>;
    isApplying?: boolean;
}

const CAMERA_MOTION_LABELS: Record<string, string> = {
    zoom_in: "推进",
    zoom_out: "拉远",
    pan_left: "左移",
    pan_right: "右移",
    shake: "震动",
    static: "静止",
};

const TRANSITION_LABELS: Record<string, string> = {
    cut: "直切",
    fade: "淡入",
    dissolve: "溶解",
    wipe: "划变",
};

const BGM_MOOD_LABELS: Record<string, string> = {
    tense: "紧张",
    sad: "悲伤",
    epic: "史诗",
    calm: "平静",
    mysterious: "神秘",
};

export function SmartVideoConfigDialog({
    isOpen,
    onClose,
    panels,
    configs,
    onApply,
    isApplying = false,
}: SmartVideoConfigDialogProps) {
    const [selectedPanelIds, setSelectedPanelIds] = useState<Set<string>>(
        new Set(configs.map(c => c.panelId))
    );

    if (!isOpen) return null;

    const handleTogglePanel = (panelId: string) => {
        setSelectedPanelIds(prev => {
            const next = new Set(prev);
            if (next.has(panelId)) {
                next.delete(panelId);
            } else {
                next.add(panelId);
            }
            return next;
        });
    };

    const handleSelectAll = () => {
        setSelectedPanelIds(new Set(configs.map(c => c.panelId)));
    };

    const handleDeselectAll = () => {
        setSelectedPanelIds(new Set());
    };

    const handleApply = async () => {
        await onApply(selectedPanelIds);
    };

    // Create a map for quick lookup
    const configMap = new Map(configs.map(c => [c.panelId, c]));
    const panelMap = new Map(panels.map(p => [p.id, p]));

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <Card className="w-full max-w-4xl max-h-[90vh] flex flex-col m-4">
                <CardContent className="p-6 flex flex-col flex-1 overflow-hidden">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <Wand2 className="h-5 w-5 text-primary" />
                            <h2 className="text-lg font-semibold">智能视频参数建议</h2>
                            <Badge variant="secondary" className="ml-2">
                                {configs.length} 个分镜
                            </Badge>
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={onClose}
                            disabled={isApplying}
                        >
                            <XCircle className="h-4 w-4" />
                        </Button>
                    </div>

                    {/* Selection controls */}
                    <div className="flex items-center gap-2 mb-4 pb-4 border-b">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleSelectAll}
                            disabled={isApplying}
                        >
                            全选
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleDeselectAll}
                            disabled={isApplying}
                        >
                            取消全选
                        </Button>
                        <span className="text-sm text-muted-foreground ml-auto">
                            已选择 {selectedPanelIds.size} / {configs.length} 个分镜
                        </span>
                    </div>

                    {/* Config list */}
                    <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                        {configs.map((config) => {
                            const panel = panelMap.get(config.panelId);
                            const isSelected = selectedPanelIds.has(config.panelId);
                            const currentConfig = panel ? {
                                duration: panel.videoDuration || 5,
                                cameraMotion: panel.cameraMotion || "static",
                                transitionType: panel.transitionType || "cut",
                                bgmMood: panel.bgmMood || "calm",
                            } : null;

                            const hasChanges = currentConfig && (
                                Math.abs(currentConfig.duration - config.duration) > 0.5 ||
                                currentConfig.cameraMotion !== config.cameraMotion ||
                                currentConfig.transitionType !== config.transitionType ||
                                currentConfig.bgmMood !== config.bgmMood
                            );

                            return (
                                <Card
                                    key={config.panelId}
                                    className={cn(
                                        "border-2 transition-all cursor-pointer",
                                        isSelected
                                            ? "border-primary bg-primary/5"
                                            : "border-transparent hover:border-muted"
                                    )}
                                    onClick={() => handleTogglePanel(config.panelId)}
                                >
                                    <CardContent className="p-4">
                                        <div className="flex items-start gap-3">
                                            {/* Checkbox */}
                                            <div className="mt-1">
                                                {isSelected ? (
                                                    <CheckCircle2 className="h-5 w-5 text-primary" />
                                                ) : (
                                                    <div className="h-5 w-5 rounded-full border-2 border-muted-foreground" />
                                                )}
                                            </div>

                                            {/* Content */}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <span className="font-medium">
                                                        分镜 {panel?.order || "?"}
                                                    </span>
                                                    {hasChanges && (
                                                        <Badge variant="outline" className="text-xs">
                                                            有变更
                                                        </Badge>
                                                    )}
                                                    {!hasChanges && (
                                                        <Badge variant="secondary" className="text-xs">
                                                            无变更
                                                        </Badge>
                                                    )}
                                                </div>

                                                <p className="text-sm text-muted-foreground mb-3 line-clamp-1">
                                                    {panel?.action || "未知动作"}
                                                </p>

                                                {/* Config comparison */}
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                                                    {/* Duration */}
                                                    <div>
                                                        <div className="flex items-center gap-1 mb-1">
                                                            <Clock className="h-3 w-3 text-muted-foreground" />
                                                            <span className="font-medium">时长</span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            {currentConfig && currentConfig.duration !== config.duration && (
                                                                <span className="text-muted-foreground line-through">
                                                                    {currentConfig.duration}s
                                                                </span>
                                                            )}
                                                            <span className={cn(
                                                                "font-semibold",
                                                                currentConfig && currentConfig.duration !== config.duration
                                                                    ? "text-primary"
                                                                    : "text-foreground"
                                                            )}>
                                                                {config.duration}s
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {/* Camera Motion */}
                                                    <div>
                                                        <div className="flex items-center gap-1 mb-1">
                                                            <Camera className="h-3 w-3 text-muted-foreground" />
                                                            <span className="font-medium">镜头</span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            {currentConfig && currentConfig.cameraMotion !== config.cameraMotion && (
                                                                <span className="text-muted-foreground line-through text-[10px]">
                                                                    {CAMERA_MOTION_LABELS[currentConfig.cameraMotion] || currentConfig.cameraMotion}
                                                                </span>
                                                            )}
                                                            <span className={cn(
                                                                "font-semibold",
                                                                currentConfig && currentConfig.cameraMotion !== config.cameraMotion
                                                                    ? "text-primary"
                                                                    : "text-foreground"
                                                            )}>
                                                                {CAMERA_MOTION_LABELS[config.cameraMotion] || config.cameraMotion}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {/* Transition */}
                                                    <div>
                                                        <div className="flex items-center gap-1 mb-1">
                                                            <Zap className="h-3 w-3 text-muted-foreground" />
                                                            <span className="font-medium">转场</span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            {currentConfig && currentConfig.transitionType !== config.transitionType && (
                                                                <span className="text-muted-foreground line-through text-[10px]">
                                                                    {TRANSITION_LABELS[currentConfig.transitionType] || currentConfig.transitionType}
                                                                </span>
                                                            )}
                                                            <span className={cn(
                                                                "font-semibold",
                                                                currentConfig && currentConfig.transitionType !== config.transitionType
                                                                    ? "text-primary"
                                                                    : "text-foreground"
                                                            )}>
                                                                {TRANSITION_LABELS[config.transitionType] || config.transitionType}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {/* BGM */}
                                                    <div>
                                                        <div className="flex items-center gap-1 mb-1">
                                                            <Music className="h-3 w-3 text-muted-foreground" />
                                                            <span className="font-medium">BGM</span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            {currentConfig && currentConfig.bgmMood !== config.bgmMood && (
                                                                <span className="text-muted-foreground line-through text-[10px]">
                                                                    {BGM_MOOD_LABELS[currentConfig.bgmMood] || currentConfig.bgmMood}
                                                                </span>
                                                            )}
                                                            <span className={cn(
                                                                "font-semibold",
                                                                currentConfig && currentConfig.bgmMood !== config.bgmMood
                                                                    ? "text-primary"
                                                                    : "text-foreground"
                                                            )}>
                                                                {BGM_MOOD_LABELS[config.bgmMood] || config.bgmMood}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Reasoning */}
                                                {config.reasoning && (
                                                    <div className="mt-3 p-2 bg-muted/50 rounded text-xs text-muted-foreground">
                                                        <span className="font-medium">推理：</span>
                                                        {config.reasoning}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>

                    {/* Footer actions */}
                    <div className="flex items-center justify-end gap-2 pt-4 border-t mt-4">
                        <Button
                            variant="outline"
                            onClick={onClose}
                            disabled={isApplying}
                        >
                            取消
                        </Button>
                        <Button
                            onClick={handleApply}
                            disabled={isApplying || selectedPanelIds.size === 0}
                        >
                            {isApplying ? (
                                <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    应用中...
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 className="h-4 w-4 mr-2" />
                                    应用选中 ({selectedPanelIds.size})
                                </>
                            )}
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

