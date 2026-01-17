"use client";

import { Palette, Lock, Unlock } from "lucide-react";
import { useSeriesData } from "@/hooks/useSeriesData";
import { IMAGE_GEN_MODELS } from "@/lib/config/constants";
import { useActiveModels } from "@/hooks/useActiveModels";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

interface QuickSeriesModelSelectorProps {
    seriesId: string;
}

export function QuickSeriesModelSelector({ seriesId }: QuickSeriesModelSelectorProps) {
    const { formState, updateField, save } = useSeriesData({ seriesId });

    const toast = useToast();

    const { models: activeImageModels } = useActiveModels("image");
    const imageOptions = activeImageModels.length > 0
        ? activeImageModels.map(m => ({ value: m.id, label: m.name }))
        : IMAGE_GEN_MODELS;

    if (!formState) return null;

    const currentModel = formState.imageGenModel || "gemini";
    const isLocked = formState.lockImageGenModel;
    const selectedModelLabel = imageOptions.find(m => m.value === currentModel)?.label || currentModel;

    const handleModelChange = async (value: string) => {
        // Optimistically update field
        updateField("imageGenModel", value);

        // Save with override
        const result = await save({ imageGenModel: value });
        if (result.success) {
            toast.success("生图模型已切换并保存");
        } else {
            toast.error(result.message || "保存失败");
        }
    };

    const toggleLock = async (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();

        const newValue = !isLocked;
        updateField("lockImageGenModel", newValue);

        const result = await save({ lockImageGenModel: newValue });
        if (result.success) {
            toast.success(newValue ? "模型参数已锁定" : "模型参数已解锁");
        } else {
            toast.error(result.message || "保存失败");
        }
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 gap-2 text-muted-foreground hover:text-foreground">
                    <Palette className="h-3.5 w-3.5" />
                    <span className="text-xs font-medium truncate max-w-[150px]">
                        <span className="opacity-70 mr-1">生图模型:</span>
                        {selectedModelLabel}
                    </span>
                    {isLocked && <Lock className="h-3 w-3 text-amber-500 ml-1" />}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-60" align="end">
                <div className="px-2 py-1.5 flex items-center justify-between text-xs font-medium text-muted-foreground">
                    <span>切换系列默认模型</span>
                    <button
                        onClick={toggleLock}
                        className={`p-1 rounded-sm transition-colors ${isLocked ? "bg-amber-100 text-amber-600 dark:bg-amber-900/30" : "hover:bg-muted text-muted-foreground"}`}
                        title={isLocked ? "点击解锁" : "点击锁定参数"}
                    >
                        {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    </button>
                </div>
                <DropdownMenuSeparator />
                {imageOptions.map((model) => (
                    <DropdownMenuItem
                        key={model.value}
                        onClick={() => handleModelChange(model.value)}
                        disabled={isLocked && currentModel !== model.value}
                        className={`flex justify-between ${currentModel === model.value ? "bg-accent/50 text-accent-foreground font-medium" : ""}`}
                    >
                        <span>{model.label}</span>
                        {currentModel === model.value && <span className="text-primary text-[10px] ml-2">当前</span>}
                    </DropdownMenuItem>
                ))}
                {isLocked && (
                    <div className="px-2 py-1.5 text-[10px] text-amber-600/80 bg-amber-50 dark:bg-amber-900/10 rounded-sm mt-1 mx-1">
                        参数已锁定，需解锁后才可切换
                    </div>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
