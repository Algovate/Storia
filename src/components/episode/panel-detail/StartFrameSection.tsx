import { useState, useMemo, useEffect } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";
import { FrameDisplay } from "./FrameDisplay";
import { parsePanelKeyframes } from "@/lib/panels/keyframes";

interface StartFrameSectionProps {
    panel: Panel;
    videoModel?: string | null;
    modelCapabilities?: VideoModelCapabilities | null;
    onStartFrameChange?: (url: string | null) => void;
    onPreviewImageChange?: (url: string | null) => void;
}

export function StartFrameSection({
    panel,
    videoModel,
    modelCapabilities,
    onStartFrameChange,
    onPreviewImageChange,
}: StartFrameSectionProps) {
    const supportsStartFrame = modelCapabilities?.supportsStartFrame ?? false;
    const supportsEndFrame = modelCapabilities?.supportsEndFrame ?? false;
    const supportsReferenceImage = modelCapabilities?.supportsReferenceImage ?? false;

    // Parse keyframes to find end frame (timeRatio >= 1.0 or last keyframe)
    // Note: We check for end frame even if model doesn't support it, so we can show it with a warning
    const endFrame = useMemo(() => {
        if (!panel.keyframes) return null;
        try {
            const keyframes = parsePanelKeyframes(panel.keyframes);
            if (keyframes.length === 0) return null;
            
            // Find end frame: timeRatio >= 1.0 or the last keyframe
            const endFrameCandidate = keyframes.find(kf => kf.timeRatio >= 1.0) 
                || keyframes[keyframes.length - 1];
            
            return endFrameCandidate?.imageUrl || null;
        } catch {
            return null;
        }
    }, [panel.keyframes]);

    // Check if section has content
    const hasContent = useMemo(() => {
        return !!(panel.imageUrl || endFrame);
    }, [panel.imageUrl, endFrame]);

    // Auto-collapse if no content
    const [isExpanded, setIsExpanded] = useState(hasContent);
    
    useEffect(() => {
        if (!hasContent) {
            setIsExpanded(false);
        }
    }, [hasContent]);

    return (
        <div className="space-y-2">
            <div
                className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-2.5 py-1.5"
            >
                <div
                    className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground/90 cursor-pointer select-none flex-1"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    <div className="h-3 w-0.5 rounded-full bg-blue-500" />
                    {isExpanded ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                    <span className="text-sm font-semibold text-foreground/90">起始帧 / 尾帧</span>
                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                        <span className={panel.imageUrl ? "text-green-500" : "text-muted-foreground"}>
                            {panel.imageUrl ? "✓" : "○"}
                        </span>
                        <span>/</span>
                        <span className={endFrame ? "text-green-500" : "text-muted-foreground"}>
                            {endFrame ? "✓" : "○"}
                        </span>
                    </div>
                </div>
            </div>

            {isExpanded && (
                <div className="space-y-3 p-2.5 rounded-md border border-border/60 bg-muted/10 animate-in fade-in slide-in-from-top-2 duration-200">
                    {/* Start Frame */}
                    {panel.imageUrl ? (
                        <>
                            <div className="rounded-md border border-border/60 bg-background/50 overflow-hidden shadow-sm hover:shadow-md transition-all">
                                <div className="flex gap-3 p-2.5">
                                    <div
                                        className="relative group shrink-0 cursor-pointer"
                                        onClick={() => onPreviewImageChange?.(panel.imageUrl)}
                                    >
                                        <div className="w-40">
                                            <FrameDisplay
                                                imageUrl={panel.imageUrl}
                                                alt="Start frame"
                                                onPreview={onPreviewImageChange}
                                                onRemove={onStartFrameChange ? () => onStartFrameChange(null) : undefined}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex-1 flex items-center">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-semibold text-foreground">起始帧</span>
                                                <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">0%</span>
                                            </div>
                                            <p className="text-xs text-muted-foreground">点击缩略图可在中央大图查看</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            {/* Hint if model doesn't support start frames but supports reference images */}
                            {!supportsStartFrame && supportsReferenceImage && (
                                <div className="rounded-md border border-blue-200/70 bg-blue-50/50 dark:bg-blue-950/30 dark:border-blue-800 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
                                    <p className="font-medium mb-1">当前模型不支持起始帧控制</p>
                                    <p className="opacity-80">起始帧将作为参考图像使用，用于保持视觉一致性。</p>
                                </div>
                            )}
                            {/* Hint if model doesn't support start frames and doesn't support reference images */}
                            {!supportsStartFrame && !supportsReferenceImage && (
                                <div className="rounded-md border border-amber-200/70 bg-amber-50/50 dark:bg-amber-950/30 dark:border-amber-800 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                                    <p className="font-medium mb-1">当前模型不支持起始帧控制</p>
                                    <p className="opacity-80">起始帧仅用于显示，不会影响视频生成。</p>
                                </div>
                            )}
                        </>
                    ) : (
                        /* Empty state when no start frame */
                        <div className="rounded-md border border-dashed border-border/60 bg-muted/5 p-4 text-center">
                            <p className="text-xs text-muted-foreground mb-2">暂无起始帧和尾帧</p>
                            <p className="text-[10px] text-muted-foreground/70">
                                起始帧将在生成分镜图像时自动创建<br/>
                                尾帧可通过关键帧生成功能创建
                            </p>
                        </div>
                    )}

                    {/* End Frame - Show if end frame exists, regardless of model support */}
                    {endFrame && (
                        <>
                            {panel.imageUrl && (
                                <div className="h-px bg-border/50 w-full my-2" />
                            )}
                            <div className="rounded-md border border-purple-200/50 dark:border-purple-800/50 bg-background/50 overflow-hidden shadow-sm hover:shadow-md transition-all">
                                <div className="flex gap-3 p-2.5">
                                    <div
                                        className="relative group shrink-0 cursor-pointer"
                                        onClick={() => onPreviewImageChange?.(endFrame)}
                                    >
                                        <div className="w-40">
                                            <FrameDisplay
                                                imageUrl={endFrame}
                                                alt="End frame"
                                                onPreview={onPreviewImageChange}
                                                isLocked={true}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex-1 flex items-center">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-semibold text-foreground">尾帧</span>
                                                <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded font-medium">100%</span>
                                            </div>
                                            <p className="text-xs text-muted-foreground">点击缩略图可在中央大图查看</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            {/* Hint for models that don't support end frames but have keyframes */}
                            {!supportsEndFrame && (
                                <div className="mt-2 rounded-md border border-amber-200/70 bg-amber-50/50 dark:bg-amber-950/30 dark:border-amber-800 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                                    <p className="font-medium mb-1">当前模型不支持尾帧控制</p>
                                    <p className="opacity-80">虽然存在关键帧，但当前视频模型不支持使用尾帧约束视频生成。</p>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
