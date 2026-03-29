import { Input, LockedBadge } from "@/components/ui";
import { ShieldCheck } from "lucide-react";
import { DURATION_OPTIONS, TTS_OPTIONS, IMAGE_GEN_OPTIONS } from "@/lib/episode/formConfig";
import { CompactButtonGroup } from "@/components/ui/CompactButtonGroup";
import { cn } from "@/lib/infra/utils";
import {
    getPanelingStrategyDescription,
    PANELING_STRATEGY_OPTIONS,
    type PanelingStrategy,
} from "@/lib/story/panelingStrategy";

interface GenerationConfigSectionProps {
    isSeriesInherited: boolean;
    targetDuration: string;
    onTargetDurationChange: (duration: string) => void;
    isTargetDurationLocked: boolean;
    panelingStrategy: PanelingStrategy;
    onPanelingStrategyChange: (strategy: PanelingStrategy) => void;
    isPanelingStrategyLocked: boolean;
    editingBuffer: number;
    onEditingBufferChange: (buffer: number) => void;
    videoMode: "dialogue" | "narrative";
    onVideoModeChange: (mode: "dialogue" | "narrative") => void;
    ttsModel: string;
    onTtsModelChange: (model: string) => void;
    imageGenModel: string;
    onImageGenModelChange: (model: string) => void;
    disabled?: boolean;
}

export function GenerationConfigSection({
    isSeriesInherited,
    targetDuration,
    onTargetDurationChange,
    isTargetDurationLocked,
    panelingStrategy,
    onPanelingStrategyChange,
    isPanelingStrategyLocked,
    editingBuffer,
    onEditingBufferChange,
    videoMode,
    onVideoModeChange,
    ttsModel,
    onTtsModelChange,
    imageGenModel,
    onImageGenModelChange,
    disabled = false,
}: GenerationConfigSectionProps) {
    return (
        <div className="p-3 rounded-lg border bg-card space-y-3">
            {/* Duration */}
            <div className="flex items-center gap-2">
                <label className="text-xs font-medium w-16">
                    分镜策略
                    {isSeriesInherited && isPanelingStrategyLocked && <LockedBadge className="ml-1 inline-flex" />}
                </label>
                <div className="flex-1 space-y-1">
                    <CompactButtonGroup
                        options={PANELING_STRATEGY_OPTIONS.map((option) => ({
                            value: option.value,
                            label: option.label,
                        }))}
                        value={panelingStrategy}
                        onChange={(value) => onPanelingStrategyChange(value as PanelingStrategy)}
                        disabled={isPanelingStrategyLocked || disabled}
                        className="flex-1 [&>button]:flex-1 [&>button]:py-1.5"
                    />
                    <div className="text-[11px] text-muted-foreground">
                        {getPanelingStrategyDescription(panelingStrategy)}
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-2">
                <label className="text-xs font-medium w-16">
                    时长
                    {isSeriesInherited && isTargetDurationLocked && <LockedBadge className="ml-1 inline-flex" />}
                </label>
                <CompactButtonGroup
                    options={DURATION_OPTIONS}
                    value={targetDuration}
                    onChange={onTargetDurationChange}
                    disabled={isTargetDurationLocked || disabled}
                    className="flex-1"
                />
                <span className="text-xs text-muted-foreground">{targetDuration}s</span>
            </div>

            {/* Buffer */}
            <div className="flex items-center gap-2">
                <label className="text-xs font-medium w-16">缓冲</label>
                <Input
                    type="number"
                    min={1.0}
                    max={3.0}
                    step={0.1}
                    value={editingBuffer}
                    onChange={(e) => onEditingBufferChange(parseFloat(e.target.value) || 1.0)}
                    disabled={disabled}
                    className="h-7 w-20 text-xs"
                />
                <span className="text-xs text-muted-foreground">
                    × = {Math.round(parseInt(targetDuration) * editingBuffer)}s 素材
                </span>
            </div>

            {/* Video Mode */}
            <div className="flex items-center gap-2">
                <label className="text-xs font-medium w-16">叙事</label>
                <div className="flex gap-2 flex-1">
                    <button
                        type="button"
                        onClick={() => onVideoModeChange("narrative")}
                        disabled={disabled}
                        className={cn(
                            "px-3 py-1 rounded text-xs transition-colors flex-1",
                            videoMode === "narrative"
                                ? "bg-primary/10 border border-primary/30"
                                : "bg-muted/30 hover:bg-muted/50"
                        )}
                    >
                        解说模式
                    </button>
                    <button
                        type="button"
                        onClick={() => onVideoModeChange("dialogue")}
                        disabled={disabled}
                        className={cn(
                            "px-3 py-1 rounded text-xs transition-colors flex-1",
                            videoMode === "dialogue"
                                ? "bg-primary/10 border border-primary/30"
                                : "bg-muted/30 hover:bg-muted/50"
                        )}
                    >
                        剧情模式
                    </button>
                </div>
            </div>

            {/* TTS & Image Gen */}
            {isSeriesInherited ? (
                <div className="flex items-center gap-4 pt-2 border-t">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                        <span className="text-xs font-medium">继承配置</span>
                    </div>
                    <div className="flex gap-4 text-xs text-muted-foreground">
                        <div>
                            <span className="text-[10px]">TTS: </span>
                            <span className="font-medium">{TTS_OPTIONS.find(opt => opt.value === ttsModel)?.label}</span>
                        </div>
                        <div>
                            <span className="text-[10px]">图像: </span>
                            <span className="font-medium">{IMAGE_GEN_OPTIONS.find(opt => opt.value === imageGenModel)?.label}</span>
                        </div>
                    </div>
                </div>
            ) : (
                <>
                    <div className="flex items-center gap-2">
                        <label className="text-xs font-medium w-16">语音</label>
                        <CompactButtonGroup
                            options={TTS_OPTIONS}
                            value={ttsModel}
                            onChange={onTtsModelChange}
                            disabled={disabled}
                            className="flex-1"
                        />
                    </div>
                    <div className="flex items-center gap-2">
                        <label className="text-xs font-medium w-16">图像</label>
                        <CompactButtonGroup
                            options={IMAGE_GEN_OPTIONS}
                            value={imageGenModel}
                            onChange={onImageGenModelChange}
                            disabled={disabled}
                            className="flex-1"
                        />
                    </div>
                </>
            )}
        </div>
    );
}
