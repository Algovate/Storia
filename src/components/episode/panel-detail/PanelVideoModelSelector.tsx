"use client";

import { useState } from "react";
import { Film, Check, Loader2 } from "lucide-react";
import type { Panel } from "@/types/episode";
import { useActiveModels } from "@/hooks/useActiveModels";
import { DEFAULT_VIDEO_MODEL } from "@/lib/config/constants";
import { cn } from "@/lib/infra/utils";

interface PanelVideoModelSelectorProps {
    panel: Panel;
    episodeVideoModel: string;
    onModelChange: (model: string | null) => Promise<void>;
}

export function PanelVideoModelSelector({
    panel,
    episodeVideoModel,
    onModelChange,
}: PanelVideoModelSelectorProps) {
    const [isUpdating, setIsUpdating] = useState(false);
    const [isOpen, setIsOpen] = useState(false);

    // Fetch active video models with capabilities
    const { models: activeVideoModels, isLoading } = useActiveModels("video", { withCapabilities: true });

    // Determine display model: Panel's custom model or Episode's default
    const displayModel = panel.videoModel || episodeVideoModel || DEFAULT_VIDEO_MODEL;
    const isUsingCustomModel = panel.videoModel !== null && panel.videoModel !== undefined;

    const selectedModelData = activeVideoModels.find(m => m.id === displayModel);
    const selectedLabel = selectedModelData?.name || displayModel;

    // Get duration info for display
    const getDurationInfo = (model: typeof activeVideoModels[0]) => {
        const caps = model.detailedCapabilities as { maxDuration?: number; supportedDurations?: number[] } | undefined;
        if (caps?.supportedDurations && caps.supportedDurations.length > 0) {
            return caps.supportedDurations.join("/") + "s";
        }
        if (caps?.maxDuration) {
            return `最大${caps.maxDuration}s`;
        }
        return "";
    };

    const handleModelChange = async (value: string) => {
        if (isUpdating) return;
        setIsUpdating(true);
        setIsOpen(false);
        try {
            // "default" means use Episode's model (set to null)
            await onModelChange(value === "default" ? null : value);
        } finally {
            setIsUpdating(false);
        }
    };

    return (
        <div className="relative">
            <button
                onClick={() => !isUpdating && setIsOpen(!isOpen)}
                disabled={isUpdating || isLoading}
                className={cn(
                    "flex items-center gap-1.5 px-2 py-1 rounded text-xs border transition-colors",
                    isUsingCustomModel 
                        ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300" 
                        : "border-border bg-background hover:bg-accent",
                    (isUpdating || isLoading) && "opacity-50 cursor-not-allowed"
                )}
                type="button"
            >
                <Film className="w-3 h-3" />
                <span className="font-medium">{selectedLabel}</span>
                {selectedModelData && getDurationInfo(selectedModelData) && (
                    <span className="text-[10px] opacity-70">
                        ({getDurationInfo(selectedModelData)})
                    </span>
                )}
                {isUsingCustomModel && (
                    <span className="text-[9px] px-1 py-0.5 bg-blue-600 text-white rounded">
                        自定义
                    </span>
                )}
                {isUpdating && <Loader2 className="w-3 h-3 animate-spin" />}
            </button>

            {isOpen && (
                <>
                    {/* Backdrop */}
                    <div 
                        className="fixed inset-0 z-40" 
                        onClick={() => setIsOpen(false)}
                    />
                    
                    {/* Dropdown */}
                    <div className="absolute right-0 mt-1 w-64 bg-popover border border-border rounded-md shadow-lg z-50 max-h-80 overflow-y-auto">
                        {/* Use Episode Default Option */}
                        <button
                            onClick={() => handleModelChange("default")}
                            className={cn(
                                "w-full px-3 py-2 text-left text-sm hover:bg-accent transition-colors flex items-center gap-2",
                                !isUsingCustomModel && "bg-accent"
                            )}
                            type="button"
                        >
                            <Check className={cn(
                                "w-4 h-4",
                                !isUsingCustomModel ? "opacity-100" : "opacity-0"
                            )} />
                            <div className="flex-1">
                                <div className="font-medium">使用剧集默认</div>
                                <div className="text-xs text-muted-foreground">
                                    {episodeVideoModel || DEFAULT_VIDEO_MODEL}
                                </div>
                            </div>
                        </button>

                        <div className="h-px bg-border my-1" />

                        {/* Model Options */}
                        {activeVideoModels.map((model) => {
                            const durationInfo = getDurationInfo(model);
                            return (
                                <button
                                    key={model.id}
                                    onClick={() => handleModelChange(model.id)}
                                    className={cn(
                                        "w-full px-3 py-2 text-left text-sm hover:bg-accent transition-colors flex items-center gap-2",
                                        isUsingCustomModel && panel.videoModel === model.id && "bg-accent"
                                    )}
                                    type="button"
                                >
                                    <Check className={cn(
                                        "w-4 h-4",
                                        isUsingCustomModel && panel.videoModel === model.id ? "opacity-100" : "opacity-0"
                                    )} />
                                    <div className="flex-1">
                                        <div className="flex items-center gap-1.5">
                                            <span className="font-medium">{model.name}</span>
                                            {model.badge && (
                                                <span className="text-[9px] px-1 py-0.5 bg-muted text-muted-foreground rounded">
                                                    {model.badge}
                                                </span>
                                            )}
                                        </div>
                                        {durationInfo && (
                                            <div className="text-xs text-muted-foreground">
                                                {durationInfo}
                                            </div>
                                        )}
                                    </div>
                                </button>
                            );
                        })}

                        {activeVideoModels.length === 0 && !isLoading && (
                            <div className="px-3 py-2 text-sm text-muted-foreground text-center">
                                无可用模型
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
