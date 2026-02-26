"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Film, Palette, Check, ChevronDown, Loader2 } from "lucide-react";
import type { Panel } from "@/types/episode";
import { useActiveModels } from "@/hooks/useActiveModels";
import { usePortalPosition } from "@/hooks/usePortalPosition";
import { DEFAULT_VIDEO_MODEL, DEFAULT_IMAGE_MODEL } from "@/lib/config/constants";
import { cn } from "@/lib/infra/utils";

type ModelType = "video" | "image";

interface PanelModelSelectorProps {
    panel: Panel;
    modelType: ModelType;
    episodeDefaultModel: string;
    onModelChange: (model: string | null) => Promise<void>;
    mode?: "selector" | "split";
    onPrimaryAction?: () => void | Promise<void>;
    onPrimaryContextMenu?: (e: React.MouseEvent<HTMLButtonElement>) => void;
    primaryLabel?: string;
    primaryTitle?: string;
    isPrimaryLoading?: boolean;
    primaryDisabled?: boolean;
    className?: string;
}

const MODEL_CONFIG = {
    video: {
        icon: Film,
        defaultConstant: DEFAULT_VIDEO_MODEL,
        fieldName: "videoModel" as const,
        label: "视频生成模型",
        customBadgeClass: "bg-blue-500/90 hover:bg-blue-600",
        customButtonClass: "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
    },
    image: {
        icon: Palette,
        defaultConstant: DEFAULT_IMAGE_MODEL,
        fieldName: "imageGenModel" as const,
        label: "首帧图生成模型",
        customBadgeClass: "bg-purple-500/90 hover:bg-purple-600",
        customButtonClass: "border-purple-500 bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300",
    },
} as const;

export function PanelModelSelector({
    panel,
    modelType,
    episodeDefaultModel,
    onModelChange,
    mode = "selector",
    onPrimaryAction,
    onPrimaryContextMenu,
    primaryLabel = "生成",
    primaryTitle,
    isPrimaryLoading = false,
    primaryDisabled = false,
    className,
}: PanelModelSelectorProps) {
    const [isUpdating, setIsUpdating] = useState(false);

    // Use the portal positioning hook
    const {
        isOpen,
        position: dropdownPosition,
        triggerRef,
        toggle,
        close,
        setIsOpen
    } = usePortalPosition({ width: 256 });

    const config = MODEL_CONFIG[modelType];
    const Icon = config.icon;

    // Fetch active models with capabilities for video
    const { models: activeModels, isLoading } = useActiveModels(
        modelType,
        modelType === "video" ? { withCapabilities: true } : undefined
    );

    // Determine display model: Panel's custom model or Episode's default
    const panelModel = panel[config.fieldName];
    const displayModel = panelModel || episodeDefaultModel || config.defaultConstant;
    // Only consider it custom if panel model is explicitly set AND different from episode default
    const isUsingCustomModel = panelModel !== null && panelModel !== undefined && panelModel !== episodeDefaultModel;

    const selectedModelData = activeModels.find((m) => m.id === displayModel);
    // If we have a display model but can't find it in active lists, use the ID as label
    const selectedLabel = selectedModelData?.name || displayModel;
    const isInvalidModel = !!displayModel && !selectedModelData;

    // Get duration info for video models
    const getDurationInfo = (model: (typeof activeModels)[0]) => {
        if (modelType !== "video") return "";
        const caps = model.detailedCapabilities as
            | { maxDuration?: number; supportedDurations?: number[] }
            | undefined;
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
        close();
        try {

            // "default" means use Episode's model (set to null)
            await onModelChange(value === "default" ? null : value);
        } finally {
            setIsUpdating(false);
        }
    };

    const selectedModelDurationInfo = selectedModelData ? getDurationInfo(selectedModelData) : "";

    const handleToggle = () => {
        if (!isUpdating && !isLoading) {
            toggle();
        }
    };

    if (mode === "split") {
        const isMainDisabled = isUpdating || isLoading || isPrimaryLoading || primaryDisabled;
        const isModelDropdownDisabled = isUpdating || isLoading || isPrimaryLoading;
        const title = primaryTitle || `使用 ${selectedLabel} ${primaryLabel}`;

        return (
            <>
                <div className={cn("inline-flex items-stretch", className)}>
                    <button
                        onClick={() => {
                            if (!isMainDisabled && onPrimaryAction) {
                                void onPrimaryAction();
                            }
                        }}
                        onContextMenu={onPrimaryContextMenu}
                        disabled={isMainDisabled}
                        title={title}
                        className="inline-flex items-center gap-1.5 rounded-l border border-r-0 border-border/60 bg-background/50 px-2.5 py-1 text-[9px] hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        type="button"
                    >
                        {isPrimaryLoading ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                            <Icon className="h-3 w-3" />
                        )}
                        <span className="font-medium">{selectedLabel}</span>
                    </button>
                    <button
                        ref={triggerRef as React.RefObject<HTMLButtonElement>}
                        onClick={handleToggle}
                        disabled={isModelDropdownDisabled}
                        title="选择模型"
                        className="inline-flex items-center justify-center rounded-r border border-border/60 bg-background/50 px-1.5 py-1 text-[9px] hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        type="button"
                    >
                        {isUpdating ? <Loader2 className="h-3 w-3 animate-spin" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                </div>
                {isOpen && dropdownPosition && createPortal(
                    <>
                        <div className="fixed inset-0 z-[9998]" onClick={() => setIsOpen(false)} />
                        <div
                            className="fixed z-[9999] bg-popover border border-border rounded-md shadow-lg max-h-80 overflow-y-auto"
                            style={{
                                top: dropdownPosition.top,
                                left: dropdownPosition.left,
                                width: dropdownPosition.width,
                            }}
                        >
                            <button
                                onClick={() => handleModelChange("default")}
                                className={cn(
                                    "w-full px-3 py-2 text-left text-sm hover:bg-accent transition-colors flex items-center gap-2",
                                    !isUsingCustomModel && "bg-accent"
                                )}
                                type="button"
                            >
                                <Check
                                    className={cn(
                                        "w-4 h-4",
                                        !isUsingCustomModel ? "opacity-100" : "opacity-0"
                                    )}
                                />
                                <div className="flex-1">
                                    <div className="font-medium">使用剧集默认</div>
                                    <div className="text-xs text-muted-foreground">
                                        {episodeDefaultModel || config.defaultConstant}
                                    </div>
                                </div>
                            </button>

                            <div className="h-px bg-border my-1" />

                            {activeModels
                                .filter((model) => model.id !== episodeDefaultModel)
                                .map((model) => {
                                    const modelDurationInfo = getDurationInfo(model);
                                    const isSelected = isUsingCustomModel && panelModel === model.id;

                                    return (
                                        <button
                                            key={model.id}
                                            onClick={() => handleModelChange(model.id)}
                                            className={cn(
                                                "w-full px-3 py-2 text-left text-sm hover:bg-accent transition-colors flex items-center gap-2",
                                                isSelected && "bg-accent"
                                            )}
                                            type="button"
                                        >
                                            <Check
                                                className={cn(
                                                    "w-4 h-4",
                                                    isSelected ? "opacity-100" : "opacity-0"
                                                )}
                                            />
                                            <div className="flex-1">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="font-medium">{model.name}</span>
                                                    {model.badge && (
                                                        <span className="text-[9px] px-1 py-0.5 bg-muted text-muted-foreground rounded">
                                                            {model.badge}
                                                        </span>
                                                    )}
                                                </div>
                                                {modelDurationInfo && (
                                                    <div className="text-xs text-muted-foreground">
                                                        {modelDurationInfo}
                                                    </div>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}

                            {activeModels.filter((m) => m.id !== episodeDefaultModel).length === 0 && !isLoading && (
                                <div className="px-3 py-2 text-sm text-muted-foreground text-center">
                                    无可用模型
                                </div>
                            )}
                        </div>
                    </>,
                    document.body
                )}
            </>
        );
    }

    return (
        <>
            <button
                ref={triggerRef as React.RefObject<HTMLButtonElement>}
                onClick={handleToggle}
                disabled={isUpdating || isLoading}
                className={cn(
                    "flex items-center gap-1.5 px-2 py-1 rounded text-xs border transition-colors",
                    isUsingCustomModel
                        ? (isInvalidModel ? "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300" : config.customButtonClass)
                        : "border-border bg-background hover:bg-accent",
                    (isUpdating || isLoading) && "opacity-50 cursor-not-allowed"
                )}
                type="button"
            >
                <Icon className="w-3 h-3" />
                <span className="font-medium">{selectedLabel}</span>
                {selectedModelDurationInfo && (
                    <span className="text-[10px] opacity-70">({selectedModelDurationInfo})</span>
                )}
                {isUsingCustomModel && (
                    <span className={cn(
                        "text-[9px] px-1 py-0.5 rounded opacity-90 text-white",
                        isInvalidModel ? "bg-amber-500" : "bg-current"
                    )}>
                        {isInvalidModel ? "未启用" : "自定义"}
                    </span>
                )}
                {isUpdating && <Loader2 className="w-3 h-3 animate-spin" />}
            </button>

            {isOpen && dropdownPosition && createPortal(
                <>
                    {/* Backdrop for click outside */}
                    <div className="fixed inset-0 z-[9998]" onClick={() => setIsOpen(false)} />

                    {/* Dropdown */}
                    <div
                        className="fixed z-[9999] bg-popover border border-border rounded-md shadow-lg max-h-80 overflow-y-auto"
                        style={{
                            top: dropdownPosition.top,
                            left: dropdownPosition.left,
                            width: dropdownPosition.width,
                        }}
                    >
                        {/* Use Episode Default Option */}
                        <button
                            onClick={() => handleModelChange("default")}
                            className={cn(
                                "w-full px-3 py-2 text-left text-sm hover:bg-accent transition-colors flex items-center gap-2",
                                !isUsingCustomModel && "bg-accent"
                            )}
                            type="button"
                        >
                            <Check
                                className={cn(
                                    "w-4 h-4",
                                    !isUsingCustomModel ? "opacity-100" : "opacity-0"
                                )}
                            />
                            <div className="flex-1">
                                <div className="font-medium">使用剧集默认</div>
                                <div className="text-xs text-muted-foreground">
                                    {episodeDefaultModel || config.defaultConstant}
                                </div>
                            </div>
                        </button>

                        <div className="h-px bg-border my-1" />

                        {/* Model Options - Filter out the episode default model to avoid duplication */}
                        {activeModels
                            .filter((model) => model.id !== episodeDefaultModel)
                            .map((model) => {
                                const modelDurationInfo = getDurationInfo(model);
                                const isSelected = isUsingCustomModel && panelModel === model.id;

                                return (
                                    <button
                                        key={model.id}
                                        onClick={() => handleModelChange(model.id)}
                                        className={cn(
                                            "w-full px-3 py-2 text-left text-sm hover:bg-accent transition-colors flex items-center gap-2",
                                            isSelected && "bg-accent"
                                        )}
                                        type="button"
                                    >
                                        <Check
                                            className={cn(
                                                "w-4 h-4",
                                                isSelected ? "opacity-100" : "opacity-0"
                                            )}
                                        />
                                        <div className="flex-1">
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-medium">{model.name}</span>
                                                {model.badge && (
                                                    <span className="text-[9px] px-1 py-0.5 bg-muted text-muted-foreground rounded">
                                                        {model.badge}
                                                    </span>
                                                )}
                                            </div>
                                            {modelDurationInfo && (
                                                <div className="text-xs text-muted-foreground">
                                                    {modelDurationInfo}
                                                </div>
                                            )}
                                        </div>
                                    </button>
                                );
                            })}

                        {activeModels.filter((m) => m.id !== episodeDefaultModel).length === 0 && !isLoading && (
                            <div className="px-3 py-2 text-sm text-muted-foreground text-center">
                                无可用模型
                            </div>
                        )}
                    </div>
                </>,
                document.body
            )}
        </>
    );
}
