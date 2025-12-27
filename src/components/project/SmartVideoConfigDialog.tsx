"use client";

import { useState } from "react";
import Image from "next/image";
import { Button, Card, CardContent, Badge } from "@/components/ui";
import { CheckCircle2, XCircle, Loader2, Wand2, Clock, Camera, Zap, Music, ChevronDown, ChevronRight, Filter, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Panel, SoundDesignSpec } from "@/types/project";
import { parseSoundDesignSpec, getBgmMoodFromPanel } from "@/lib/soundDesign";

export interface VideoDirectorConfig {
    panelId: string;
    duration: number;
    cameraMotion: string;
    transitionType: string;
    bgmMood: string;
    soundDesign?: SoundDesignSpec;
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
    const [expandedReasoning, setExpandedReasoning] = useState<Set<string>>(new Set());
    const [showOnlyChanges, setShowOnlyChanges] = useState(false);

    if (!isOpen) return null;

    // Create maps for quick lookup
    const panelMap = new Map(panels.map(p => [p.id, p]));

    // Count panels with changes
    const panelsWithChanges = configs.filter(config => {
        const panel = panelMap.get(config.panelId);
        if (!panel) return false;
        
        // Get current BGM mood from soundDesignSpec
        const currentBgmMood = getBgmMoodFromPanel(panel);
        const configBgmMood = config.soundDesign?.bgm?.mood || config.bgmMood;
        
        const currentConfig = {
            duration: panel.videoDuration || 5,
            cameraMotion: panel.cameraMotion || "static",
            transitionType: panel.transitionType || "cut",
        };
        const hasVideoChanges = Math.abs(currentConfig.duration - config.duration) > 0.5 ||
            currentConfig.cameraMotion !== config.cameraMotion ||
            currentConfig.transitionType !== config.transitionType;
        
        const hasBgmChanges = currentBgmMood !== configBgmMood;
        
        // Check sound design changes
        const currentSoundDesign = parseSoundDesignSpec(panel.soundDesignSpec);
        const hasSoundDesignChanges = config.soundDesign && (
            JSON.stringify(currentSoundDesign?.soundEffects || []) !== JSON.stringify(config.soundDesign.soundEffects || []) ||
            JSON.stringify(currentSoundDesign?.bgm) !== JSON.stringify(config.soundDesign.bgm)
        );
        
        return hasVideoChanges || hasBgmChanges || hasSoundDesignChanges;
    });

    const filteredConfigs = showOnlyChanges
        ? configs.filter(c => panelsWithChanges.some(p => p.panelId === c.panelId))
        : configs;

    const toggleReasoning = (panelId: string) => {
        setExpandedReasoning(prev => {
            const next = new Set(prev);
            if (next.has(panelId)) {
                next.delete(panelId);
            } else {
                next.add(panelId);
            }
            return next;
        });
    };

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

    const handleSelectChangesOnly = () => {
        setSelectedPanelIds(new Set(panelsWithChanges.map(c => c.panelId)));
    };

    const handleDeselectAll = () => {
        setSelectedPanelIds(new Set());
    };

    const handleApply = async () => {
        await onApply(selectedPanelIds);
    };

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
                    <div className="flex items-center gap-2 mb-4 pb-4 border-b flex-wrap">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleSelectAll}
                            disabled={isApplying}
                        >
                            全选
                        </Button>
                        {panelsWithChanges.length > 0 && panelsWithChanges.length < configs.length && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleSelectChangesOnly}
                                disabled={isApplying}
                                className="gap-1"
                            >
                                <Filter className="h-3 w-3" />
                                仅选有变更 ({panelsWithChanges.length})
                            </Button>
                        )}
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleDeselectAll}
                            disabled={isApplying}
                        >
                            取消全选
                        </Button>
                        <Button
                            variant={showOnlyChanges ? "default" : "outline"}
                            size="sm"
                            onClick={() => setShowOnlyChanges(!showOnlyChanges)}
                            disabled={isApplying || panelsWithChanges.length === 0}
                            className="gap-1"
                        >
                            <Filter className="h-3 w-3" />
                            {showOnlyChanges ? "显示全部" : "仅显示变更"}
                        </Button>
                        <span className="text-sm text-muted-foreground ml-auto">
                            已选择 {selectedPanelIds.size} / {configs.length} 个分镜
                        </span>
                    </div>

                    {/* Config list */}
                    <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                        {filteredConfigs.length === 0 ? (
                            <div className="text-center text-muted-foreground py-8">
                                没有符合条件的分镜
                            </div>
                        ) : filteredConfigs.map((config) => {
                            const panel = panelMap.get(config.panelId);
                            const isSelected = selectedPanelIds.has(config.panelId);
                            const isReasoningExpanded = expandedReasoning.has(config.panelId);
                            // Get current BGM mood from soundDesignSpec
                            const currentBgmMood = panel ? getBgmMoodFromPanel(panel) : null;
                            const configBgmMood = config.soundDesign?.bgm?.mood || config.bgmMood;
                            
                            const currentConfig = panel ? {
                                duration: panel.videoDuration || 5,
                                cameraMotion: panel.cameraMotion || "static",
                                transitionType: panel.transitionType || "cut",
                            } : null;
                            
                            const currentSoundDesign = panel ? parseSoundDesignSpec(panel.soundDesignSpec) : null;
                            const hasVideoChanges = currentConfig && (
                                Math.abs(currentConfig.duration - config.duration) > 0.5 ||
                                currentConfig.cameraMotion !== config.cameraMotion ||
                                currentConfig.transitionType !== config.transitionType
                            );
                            const hasBgmChanges = currentBgmMood !== configBgmMood;
                            const hasSoundDesignChanges = config.soundDesign && (
                                JSON.stringify(currentSoundDesign?.soundEffects || []) !== JSON.stringify(config.soundDesign.soundEffects || []) ||
                                JSON.stringify(currentSoundDesign?.bgm) !== JSON.stringify(config.soundDesign.bgm)
                            );
                            const hasChanges = hasVideoChanges || hasBgmChanges || hasSoundDesignChanges;

                            return (
                                <Card
                                    key={config.panelId}
                                    className={cn(
                                        "border-2 transition-all cursor-pointer",
                                        isSelected
                                            ? "border-primary bg-primary/20"
                                            : "border-transparent hover:border-muted",
                                        hasChanges && "ring-1 ring-primary/30"
                                    )}
                                    onClick={() => handleTogglePanel(config.panelId)}
                                >
                                    <CardContent className="p-4">
                                        <div className="flex items-start gap-3">
                                            {/* Checkbox */}
                                            <div className="mt-1 shrink-0">
                                                {isSelected ? (
                                                    <CheckCircle2 className="h-5 w-5 text-primary" />
                                                ) : (
                                                    <div className="h-5 w-5 rounded-full border-2 border-muted-foreground" />
                                                )}
                                            </div>

                                            {/* Thumbnail */}
                                            {panel?.imageUrl && (
                                                <div className="relative w-16 h-16 shrink-0 rounded overflow-hidden bg-muted">
                                                    <Image
                                                        src={panel.imageUrl}
                                                        alt={`分镜 ${panel.order + 1}`}
                                                        fill
                                                        className="object-cover"
                                                        sizes="64px"
                                                    />
                                                </div>
                                            )}

                                            {/* Content */}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <span className="font-medium">
                                                        分镜 {panel ? panel.order + 1 : "?"}
                                                    </span>
                                                    {hasChanges ? (
                                                        <Badge variant="default" className="text-xs bg-primary text-primary-foreground">
                                                            有变更
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="secondary" className="text-xs">
                                                            无变更
                                                        </Badge>
                                                    )}
                                                </div>

                                                <p className="text-sm text-muted-foreground mb-3 line-clamp-1">
                                                    {panel?.action || "未知动作"}
                                                </p>

                                                {/* Config comparison */}
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs mb-3">
                                                    {/* Duration */}
                                                    <div>
                                                        <div className="flex items-center gap-1 mb-1">
                                                            <Clock className="h-3 w-3 text-muted-foreground" />
                                                            <span className="font-medium">时长</span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            {currentConfig && Math.abs(currentConfig.duration - config.duration) > 0.5 && (
                                                                <span className="text-muted-foreground line-through">
                                                                    {currentConfig.duration}s
                                                                </span>
                                                            )}
                                                            <span className={cn(
                                                                "font-semibold",
                                                                currentConfig && Math.abs(currentConfig.duration - config.duration) > 0.5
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
                                                            {hasBgmChanges && currentBgmMood && (
                                                                <span className="text-muted-foreground line-through text-[10px]">
                                                                    {BGM_MOOD_LABELS[currentBgmMood] || currentBgmMood}
                                                                </span>
                                                            )}
                                                            <span className={cn(
                                                                "font-semibold",
                                                                hasBgmChanges
                                                                    ? "text-primary"
                                                                    : "text-foreground"
                                                            )}>
                                                                {BGM_MOOD_LABELS[configBgmMood] || configBgmMood || "calm"}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Sound Design Section */}
                                                {config.soundDesign && (
                                                    <div className="mt-3 pt-3 border-t">
                                                        <div className="flex items-center gap-1 mb-2">
                                                            <Volume2 className="h-3 w-3 text-muted-foreground" />
                                                            <span className="font-medium text-xs">声音设计</span>
                                                        </div>
                                                        
                                                        {/* Sound Effects */}
                                                        {config.soundDesign.soundEffects && config.soundDesign.soundEffects.length > 0 && (
                                                            <div className="mb-2">
                                                                <span className="text-[10px] text-muted-foreground">音效: </span>
                                                                <div className="flex flex-wrap gap-1 mt-1">
                                                                    {config.soundDesign.soundEffects.map((sfx, idx) => (
                                                                        <Badge key={idx} variant="secondary" className="text-[10px]">
                                                                            {sfx.type} @ {sfx.triggerTime.toFixed(1)}s
                                                                            {sfx.intensity && ` (${sfx.intensity === "high" ? "高" : sfx.intensity === "medium" ? "中" : "低"})`}
                                                                        </Badge>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}
                                                        
                                                        {/* BGM Plan */}
                                                        {config.soundDesign.bgm && (
                                                            <div>
                                                                <span className="text-[10px] text-muted-foreground">BGM: </span>
                                                                <div className="flex flex-wrap gap-1 mt-1">
                                                                    <Badge variant="secondary" className="text-[10px]">
                                                                        {BGM_MOOD_LABELS[config.soundDesign.bgm.mood] || config.soundDesign.bgm.mood}
                                                                    </Badge>
                                                                    {config.soundDesign.bgm.bpmRange && (
                                                                        <Badge variant="secondary" className="text-[10px]">
                                                                            BPM: {config.soundDesign.bgm.bpmRange[0]}-{config.soundDesign.bgm.bpmRange[1]}
                                                                        </Badge>
                                                                    )}
                                                                    {config.soundDesign.bgm.climaxPoint !== undefined && (
                                                                        <Badge variant="secondary" className="text-[10px]">
                                                                            高潮: {config.soundDesign.bgm.climaxPoint.toFixed(1)}s
                                                                        </Badge>
                                                                    )}
                                                                    {config.soundDesign.bgm.fadeIn && (
                                                                        <Badge variant="secondary" className="text-[10px]">淡入</Badge>
                                                                    )}
                                                                    {config.soundDesign.bgm.fadeOut && (
                                                                        <Badge variant="secondary" className="text-[10px]">淡出</Badge>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {/* Collapsible Reasoning */}
                                                {config.reasoning && (
                                                    <div className="mt-3">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                toggleReasoning(config.panelId);
                                                            }}
                                                            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                                                        >
                                                            {isReasoningExpanded ? (
                                                                <ChevronDown className="h-3 w-3" />
                                                            ) : (
                                                                <ChevronRight className="h-3 w-3" />
                                                            )}
                                                            <span className="font-medium">AI推理</span>
                                                        </button>
                                                        {isReasoningExpanded && (
                                                            <div className="mt-2 p-2 bg-muted rounded text-xs text-foreground">
                                                                {config.reasoning}
                                                            </div>
                                                        )}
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

