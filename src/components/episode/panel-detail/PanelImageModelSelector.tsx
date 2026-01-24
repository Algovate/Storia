"use client";

import { useState } from "react";
import { Palette, Check, Loader2 } from "lucide-react";
import type { Panel } from "@/types/episode";
import { useActiveModels } from "@/hooks/useActiveModels";
import { DEFAULT_IMAGE_MODEL } from "@/lib/config/constants";
import { cn } from "@/lib/infra/utils";

interface PanelImageModelSelectorProps {
    panel: Panel;
    episodeImageModel: string;
    onModelChange: (model: string | null) => Promise<void>;
}

export function PanelImageModelSelector({
    panel,
    episodeImageModel,
    onModelChange,
}: PanelImageModelSelectorProps) {
    const [isUpdating, setIsUpdating] = useState(false);
    const [isOpen, setIsOpen] = useState(false);

    // Fetch active image models
    const { models: activeImageModels, isLoading } = useActiveModels("image");

    // Determine display model: Panel's custom model or Episode's default
    const displayModel = panel.imageGenModel || episodeImageModel || DEFAULT_IMAGE_MODEL;
    const isUsingCustomModel = panel.imageGenModel !== null && panel.imageGenModel !== undefined;

    const selectedModelData = activeImageModels.find(m => m.id === displayModel);
    const selectedLabel = selectedModelData?.name || displayModel;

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
                        ? "border-purple-500 bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300" 
                        : "border-border bg-background hover:bg-accent",
                    (isUpdating || isLoading) && "opacity-50 cursor-not-allowed"
                )}
                type="button"
            >
                <Palette className="w-3 h-3" />
                <span className="font-medium">{selectedLabel}</span>
                {isUsingCustomModel && (
                    <span className="text-[9px] px-1 py-0.5 bg-purple-600 text-white rounded">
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
                                    {episodeImageModel || DEFAULT_IMAGE_MODEL}
                                </div>
                            </div>
                        </button>

                        <div className="h-px bg-border my-1" />

                        {/* Model Options */}
                        {activeImageModels.map((model) => (
                            <button
                                key={model.id}
                                onClick={() => handleModelChange(model.id)}
                                className={cn(
                                    "w-full px-3 py-2 text-left text-sm hover:bg-accent transition-colors flex items-center gap-2",
                                    isUsingCustomModel && panel.imageGenModel === model.id && "bg-accent"
                                )}
                                type="button"
                            >
                                <Check className={cn(
                                    "w-4 h-4",
                                    isUsingCustomModel && panel.imageGenModel === model.id ? "opacity-100" : "opacity-0"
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
                                </div>
                            </button>
                        ))}

                        {activeImageModels.length === 0 && !isLoading && (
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
