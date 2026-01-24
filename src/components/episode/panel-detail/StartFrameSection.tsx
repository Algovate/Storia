import { useState, useMemo, useEffect, useRef } from "react";
import Image from "next/image";
import { ChevronDown, ChevronRight, Maximize2, Upload, Sparkles, RefreshCw, Loader2 } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";
import { FrameDisplay } from "./FrameDisplay";
import { parsePanelKeyframes } from "@/lib/panels/keyframes";
import { canGenerateGrid } from "@/lib/modelCapabilities/gridSupport";

interface StartFrameSectionProps {
    panel: Panel;
    episodeId: string;
    videoModel?: string | null;
    modelCapabilities?: VideoModelCapabilities | null;
    onStartFrameChange?: (url: string | null) => void;
    onPreviewImageChange?: (url: string | null) => void;
    shotTimelineGridImage?: string | null;
    onGenerateShotTimelineGrid?: (options?: { saveToPanel?: boolean; regeneratePlan?: boolean }) => Promise<{ plan: any; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean }>;
    isGeneratingShotTimelineGrid?: boolean;
}

export function StartFrameSection({
    panel,
    episodeId,
    videoModel,
    modelCapabilities,
    onStartFrameChange,
    onPreviewImageChange,
    shotTimelineGridImage,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelineGrid = false,
}: StartFrameSectionProps) {
    const startFrameFileInputRef = useRef<HTMLInputElement>(null);
    const endFrameFileInputRef = useRef<HTMLInputElement>(null);
    const [isUploadingStartFrame, setIsUploadingStartFrame] = useState(false);
    const [isUploadingEndFrame, setIsUploadingEndFrame] = useState(false);
    const [isGeneratingStartFrame, setIsGeneratingStartFrame] = useState(false);
    const [isGeneratingEndFrame, setIsGeneratingEndFrame] = useState(false);

    // Upload start frame
    const handleStartFrameUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploadingStartFrame(true);
        try {
            // Convert file to base64
            const arrayBuffer = await file.arrayBuffer();
            const base64Data = Buffer.from(arrayBuffer).toString("base64");
            
            // Save image and get URL
            const response = await fetch(`/api/episodes/${episodeId}/panels/${panel.id}/image`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ 
                    imageData: base64Data,
                    mimeType: file.type 
                }),
            });

            if (!response.ok) throw new Error("Upload failed");

            const data = await response.json();
            if (data.imageUrl) {
                onStartFrameChange?.(data.imageUrl);
            }
        } catch (error) {
            console.error("Failed to upload start frame:", error);
        } finally {
            setIsUploadingStartFrame(false);
            if (startFrameFileInputRef.current) {
                startFrameFileInputRef.current.value = "";
            }
        }
    };

    // Generate start frame
    const handleGenerateStartFrame = async () => {
        setIsGeneratingStartFrame(true);
        try {
            const response = await fetch(`/api/episodes/${episodeId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId: panel.id }),
            });

            if (!response.ok) throw new Error("Generation failed");
            // The image will be updated via socket/refetch
        } catch (error) {
            console.error("Failed to generate start frame:", error);
        } finally {
            setIsGeneratingStartFrame(false);
        }
    };

    // Upload end frame
    const handleEndFrameUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploadingEndFrame(true);
        try {
            const formData = new FormData();
            formData.append("file", file);

            const response = await fetch(`/api/episodes/${episodeId}/panels/${panel.id}/end-frame`, {
                method: "PUT",
                body: formData,
            });

            if (!response.ok) throw new Error("Upload failed");

            const data = await response.json();
            // End frame is stored in keyframes, need to refresh
            window.location.reload();
        } catch (error) {
            console.error("Failed to upload end frame:", error);
        } finally {
            setIsUploadingEndFrame(false);
            if (endFrameFileInputRef.current) {
                endFrameFileInputRef.current.value = "";
            }
        }
    };

    // Generate end frame
    const handleGenerateEndFrame = async () => {
        setIsGeneratingEndFrame(true);
        try {
            const response = await fetch(`/api/episodes/${episodeId}/panels/${panel.id}/end-frame`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ timeRatio: 1.0 }),
            });

            if (!response.ok) throw new Error("Generation failed");
            // The end frame will be updated via socket/refetch
        } catch (error) {
            console.error("Failed to generate end frame:", error);
        } finally {
            setIsGeneratingEndFrame(false);
        }
    };
    
    // Determine model support for start/end frames
    const supportsStartFrame = modelCapabilities?.supportsStartFrame ?? true;
    const supportsEndFrame = modelCapabilities?.supportsEndFrame ?? true;
    
    // Determine if Grid image should be shown
    const canShowGrid = useMemo(() => canGenerateGrid(modelCapabilities), [modelCapabilities]);
    
    const activeGridImage = shotTimelineGridImage || panel.shotTimelineGridImageUrl;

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
        return !!(panel.imageUrl || endFrame || (canShowGrid && activeGridImage) || !canShowGrid);
    }, [panel.imageUrl, endFrame, canShowGrid, activeGridImage]);

    // Auto-collapse if no content
    const [isExpanded, setIsExpanded] = useState(hasContent);
    
    useEffect(() => {
        if (!hasContent) {
            setIsExpanded(false);
        }
    }, [hasContent]);

    return (
        <div className="space-y-1.5">
            <div
                className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-2.5 py-1"
            >
                <div
                    className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground/90 cursor-pointer select-none flex-1"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    <div className="h-3 w-0.5 rounded-full bg-blue-500" />
                    {isExpanded ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                    <span className="text-xs font-semibold text-foreground/90">视觉参考</span>
                    <div className="flex items-center gap-1 text-[9px] text-muted-foreground">
                        <span className={panel.imageUrl ? (supportsStartFrame ? "text-green-500" : "text-yellow-500") : "text-muted-foreground"}>
                            {panel.imageUrl ? (supportsStartFrame ? "✓" : "⚠") : (supportsStartFrame ? "○" : "-")}
                        </span>
                        <span>/</span>
                        <span className={endFrame ? (supportsEndFrame ? "text-green-500" : "text-yellow-500") : "text-muted-foreground"}>
                            {endFrame ? (supportsEndFrame ? "✓" : "⚠") : (supportsEndFrame ? "○" : "-")}
                        </span>
                        {canShowGrid && (
                            <>
                                <span>/</span>
                                <span className={activeGridImage ? "text-green-500" : "text-muted-foreground"}>
                                    {activeGridImage ? "✓" : "○"}
                                </span>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {isExpanded && (
                <div className="space-y-2 p-2 rounded-md border border-border/60 bg-muted/10 animate-in fade-in slide-in-from-top-2 duration-200">
                    {/* Grid Layout: 3 columns (Start Frame, End Frame, Grid) */}
                    <div className="grid grid-cols-3 gap-2">
                        {/* Start Frame */}
                        <div className="flex flex-col">
                            {panel.imageUrl ? (
                                <>
                                    <div className={`rounded-md border-2 ${
                                        supportsStartFrame 
                                            ? 'border-blue-500/60' 
                                            : 'border-border/30'
                                    } bg-background/50 overflow-hidden shadow-sm hover:shadow-md transition-all ${
                                        !supportsStartFrame && 'opacity-60'
                                    }`}>
                                        <div
                                            className="relative group cursor-pointer"
                                            onClick={() => onPreviewImageChange?.(panel.imageUrl)}
                                        >
                                            <div className="w-full">
                                                <FrameDisplay
                                                    imageUrl={panel.imageUrl}
                                                    alt="Start frame"
                                                    onPreview={onPreviewImageChange}
                                                    onRemove={supportsStartFrame && onStartFrameChange ? () => onStartFrameChange(null) : undefined}
                                                    isLocked={!supportsStartFrame}
                                                />
                                            </div>
                                            {!supportsStartFrame && (
                                                <div className="absolute top-1 right-1 px-1.5 py-0.5 bg-red-500/90 text-white text-[8px] font-semibold rounded">
                                                    已禁用
                                                </div>
                                            )}
                                        </div>
                                        <div className={`p-1.5 ${
                                            supportsStartFrame
                                                ? 'bg-blue-50/30 dark:bg-blue-950/20'
                                                : 'bg-muted/20'
                                        }`}>
                                            <div className="flex items-center gap-1">
                                                <span className={`text-[10px] font-semibold ${
                                                    supportsStartFrame 
                                                        ? 'text-blue-700 dark:text-blue-300'
                                                        : 'text-muted-foreground'
                                                }`}>
                                                    起始帧{!supportsStartFrame && '（仅参考）'}
                                                </span>
                                                <span className={`text-[8px] ${
                                                    supportsStartFrame
                                                        ? 'text-blue-600/70 dark:text-blue-400/70'
                                                        : 'text-muted-foreground/70'
                                                }`}>
                                                    {supportsStartFrame ? '已激活' : '模型不支持'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    {supportsStartFrame && (
                                        <div className="flex gap-1 mt-1">
                                            <input
                                                ref={startFrameFileInputRef}
                                                type="file"
                                                accept="image/*"
                                                onChange={handleStartFrameUpload}
                                                className="hidden"
                                            />
                                            <button
                                                onClick={() => startFrameFileInputRef.current?.click()}
                                                disabled={isUploadingStartFrame || isGeneratingStartFrame}
                                                className="flex-1 px-1.5 py-0.5 text-[8px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
                                                title="上传"
                                            >
                                                {isUploadingStartFrame ? (
                                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                                ) : (
                                                    <Upload className="h-2.5 w-2.5" />
                                                )}
                                            </button>
                                            <button
                                                onClick={handleGenerateStartFrame}
                                                disabled={isUploadingStartFrame || isGeneratingStartFrame}
                                                className="flex-1 px-1.5 py-0.5 text-[8px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
                                                title="重新生成"
                                            >
                                                {isGeneratingStartFrame ? (
                                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                                ) : (
                                                    <RefreshCw className="h-2.5 w-2.5" />
                                                )}
                                            </button>
                                        </div>
                                    )}
                                </>
                            ) : (
                                supportsStartFrame ? (
                                    <div className="rounded-md border-2 border-dashed border-border/40 bg-muted/5 p-2 text-center min-h-[80px] flex flex-col items-center justify-center opacity-60">
                                        <p className="text-[9px] text-muted-foreground/70">暂无起始帧</p>
                                        <p className="text-[8px] text-muted-foreground/50 mt-0.5">未激活</p>
                                        <div className="flex gap-1 mt-1.5">
                                            <input
                                                ref={startFrameFileInputRef}
                                                type="file"
                                                accept="image/*"
                                                onChange={handleStartFrameUpload}
                                                className="hidden"
                                            />
                                            <button
                                                onClick={() => startFrameFileInputRef.current?.click()}
                                                disabled={isUploadingStartFrame}
                                                className="px-2 py-1 text-[8px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-0.5"
                                            >
                                                {isUploadingStartFrame ? (
                                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                                ) : (
                                                    <Upload className="h-2.5 w-2.5" />
                                                )}
                                                上传
                                            </button>
                                            <button
                                                onClick={handleGenerateStartFrame}
                                                disabled={isGeneratingStartFrame}
                                                className="px-2 py-1 text-[8px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-0.5"
                                            >
                                                {isGeneratingStartFrame ? (
                                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                                ) : (
                                                    <Sparkles className="h-2.5 w-2.5" />
                                                )}
                                                生成
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="rounded-md border-2 border-dashed border-border/30 bg-muted/3 p-2 text-center min-h-[80px] flex flex-col items-center justify-center opacity-40">
                                        <p className="text-[9px] text-muted-foreground/50">起始帧</p>
                                        <p className="text-[8px] text-muted-foreground/40 mt-0.5">已禁用</p>
                                    </div>
                                )
                            )}
                        </div>

                        {/* End Frame */}
                        <div className="flex flex-col">
                            {endFrame ? (
                                <>
                                    <div className={`rounded-md border-2 ${
                                        supportsEndFrame 
                                            ? 'border-purple-500/60' 
                                            : 'border-border/30'
                                    } bg-background/50 overflow-hidden shadow-sm hover:shadow-md transition-all ${
                                        !supportsEndFrame && 'opacity-60'
                                    }`}>
                                        <div
                                            className="relative group cursor-pointer"
                                            onClick={() => onPreviewImageChange?.(endFrame)}
                                        >
                                            <div className="w-full">
                                                <FrameDisplay
                                                    imageUrl={endFrame}
                                                    alt="End frame"
                                                    onPreview={onPreviewImageChange}
                                                    isLocked={true}
                                                />
                                            </div>
                                            {!supportsEndFrame && (
                                                <div className="absolute top-1 right-1 px-1.5 py-0.5 bg-red-500/90 text-white text-[8px] font-semibold rounded">
                                                    已禁用
                                                </div>
                                            )}
                                        </div>
                                        <div className={`p-1.5 ${
                                            supportsEndFrame
                                                ? 'bg-purple-50/30 dark:bg-purple-950/20'
                                                : 'bg-muted/20'
                                        }`}>
                                            <div className="flex items-center gap-1">
                                                <span className={`text-[10px] font-semibold ${
                                                    supportsEndFrame 
                                                        ? 'text-purple-700 dark:text-purple-300'
                                                        : 'text-muted-foreground'
                                                }`}>
                                                    尾帧{!supportsEndFrame && '（仅参考）'}
                                                </span>
                                                <span className={`text-[8px] ${
                                                    supportsEndFrame
                                                        ? 'text-purple-600/70 dark:text-purple-400/70'
                                                        : 'text-muted-foreground/70'
                                                }`}>
                                                    {supportsEndFrame ? '已激活' : '模型不支持'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    {supportsEndFrame && (
                                        <div className="flex gap-1 mt-1">
                                            <input
                                                ref={endFrameFileInputRef}
                                                type="file"
                                                accept="image/*"
                                                onChange={handleEndFrameUpload}
                                                className="hidden"
                                            />
                                            <button
                                                onClick={() => endFrameFileInputRef.current?.click()}
                                                disabled={isUploadingEndFrame || isGeneratingEndFrame}
                                                className="flex-1 px-1.5 py-0.5 text-[8px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
                                                title="上传"
                                            >
                                                {isUploadingEndFrame ? (
                                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                                ) : (
                                                    <Upload className="h-2.5 w-2.5" />
                                                )}
                                            </button>
                                            <button
                                                onClick={handleGenerateEndFrame}
                                                disabled={isUploadingEndFrame || isGeneratingEndFrame}
                                                className="flex-1 px-1.5 py-0.5 text-[8px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
                                                title="重新生成"
                                            >
                                                {isGeneratingEndFrame ? (
                                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                                ) : (
                                                    <RefreshCw className="h-2.5 w-2.5" />
                                                )}
                                            </button>
                                        </div>
                                    )}
                                </>
                            ) : (
                                supportsEndFrame ? (
                                    <div className="rounded-md border-2 border-dashed border-border/40 bg-muted/5 p-2 text-center min-h-[80px] flex flex-col items-center justify-center opacity-60">
                                        <p className="text-[9px] text-muted-foreground/70">暂无尾帧</p>
                                        <p className="text-[8px] text-muted-foreground/50 mt-0.5">未激活</p>
                                        <div className="flex gap-1 mt-1.5">
                                            <input
                                                ref={endFrameFileInputRef}
                                                type="file"
                                                accept="image/*"
                                                onChange={handleEndFrameUpload}
                                                className="hidden"
                                            />
                                            <button
                                                onClick={() => endFrameFileInputRef.current?.click()}
                                                disabled={isUploadingEndFrame}
                                                className="px-2 py-1 text-[8px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-0.5"
                                            >
                                                {isUploadingEndFrame ? (
                                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                                ) : (
                                                    <Upload className="h-2.5 w-2.5" />
                                                )}
                                                上传
                                            </button>
                                            <button
                                                onClick={handleGenerateEndFrame}
                                                disabled={isGeneratingEndFrame || !panel.imageUrl}
                                                className="px-2 py-1 text-[8px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-0.5"
                                            >
                                                {isGeneratingEndFrame ? (
                                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                                ) : (
                                                    <Sparkles className="h-2.5 w-2.5" />
                                                )}
                                                生成
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="rounded-md border-2 border-dashed border-border/30 bg-muted/3 p-2 text-center min-h-[80px] flex flex-col items-center justify-center opacity-40">
                                        <p className="text-[9px] text-muted-foreground/50">尾帧</p>
                                        <p className="text-[8px] text-muted-foreground/40 mt-0.5">已禁用</p>
                                    </div>
                                )
                            )}
                        </div>

                        {/* Grid Image */}
                        {canShowGrid ? (
                            <div className="flex flex-col">
                                {activeGridImage ? (
                                    <>
                                        <div className="group relative rounded-md border-2 border-indigo-500/60 bg-background/50 overflow-hidden shadow-sm hover:shadow-md transition-all">
                                            <div
                                                className="relative cursor-pointer"
                                                onClick={() => onPreviewImageChange?.(activeGridImage)}
                                            >
                                                <Image
                                                    src={activeGridImage}
                                                    alt="Timeline Grid"
                                                    width={0}
                                                    height={0}
                                                    sizes="100vw"
                                                    className="w-full h-auto object-contain"
                                                    unoptimized
                                                />
                                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                                    <Maximize2 className="h-3 w-3 text-white" />
                                                </div>
                                            </div>
                                            <div className="p-1.5 bg-indigo-50/30 dark:bg-indigo-950/20">
                                                <div className="flex items-center gap-1">
                                                    <span className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">Grid</span>
                                                    <span className="text-[8px] text-indigo-600/70 dark:text-indigo-400/70">已激活</span>
                                                </div>
                                            </div>
                                        </div>
                                        {onGenerateShotTimelineGrid && (
                                            <div className="flex gap-1 mt-1">
                                                <button
                                                    onClick={() => onGenerateShotTimelineGrid({ regeneratePlan: false, saveToPanel: true })}
                                                    disabled={isGeneratingShotTimelineGrid}
                                                    className="flex-1 px-1.5 py-0.5 text-[8px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
                                                    title="重新生成"
                                                >
                                                    {isGeneratingShotTimelineGrid ? (
                                                        <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                                    ) : (
                                                        <RefreshCw className="h-2.5 w-2.5" />
                                                    )}
                                                </button>
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <div className="rounded-md border-2 border-dashed border-border/40 bg-muted/5 p-2 text-center min-h-[80px] flex flex-col items-center justify-center opacity-60">
                                        <p className="text-[9px] text-muted-foreground/70">暂无 Grid</p>
                                        <p className="text-[8px] text-muted-foreground/50 mt-0.5">未激活</p>
                                        {onGenerateShotTimelineGrid && (
                                            <button
                                                onClick={() => onGenerateShotTimelineGrid({ regeneratePlan: false, saveToPanel: true })}
                                                disabled={isGeneratingShotTimelineGrid}
                                                className="mt-1.5 px-2 py-1 text-[8px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-0.5"
                                            >
                                                {isGeneratingShotTimelineGrid ? (
                                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                                ) : (
                                                    <Sparkles className="h-2.5 w-2.5" />
                                                )}
                                                生成
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="flex flex-col">
                                <div className="rounded-md border-2 border-dashed border-border/30 bg-muted/3 p-2 text-center min-h-[80px] flex flex-col items-center justify-center opacity-40">
                                    <p className="text-[9px] text-muted-foreground/50">Grid</p>
                                    <p className="text-[8px] text-muted-foreground/40 mt-0.5">已禁用</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
