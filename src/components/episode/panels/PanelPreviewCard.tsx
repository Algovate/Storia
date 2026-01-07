
"use client";

import Image from "next/image";
import { Button, Badge, ConfirmDialog } from "@/components/ui";
import {
    Loader2, Music, Video, ChevronLeft, ChevronRight,
    LayoutGrid, Play, RotateCcw, XCircle,
    Sparkles, Volume2, ImageIcon, Trash2, GripVertical, Link2, GitBranch, Link
} from "lucide-react";
import { useState, useRef } from "react";
import type { Panel } from "@/types/episode";
import { willTriggerChainGeneration, getChainGenerationTooltip } from "@/lib/video/modelCapabilities";
import { isContinuationChain } from "@/lib/panels/chain";

interface PanelPreviewCardProps {
    // Panel data
    panel: Panel | undefined;
    previousPanel?: Panel | null;
    panelIndex: number;
    totalPanels: number;
    aspectRatio?: string;

    // State
    isGenerating: boolean;
    regeneratingPanel: string | null;
    isVideoPlaying: boolean;
    generatingAudioPanel: string | null;
    generatingVideoPanel: string | null;
    selectedGenerationModel: string;

    // Handlers
    onPrevPanel: () => void;
    onNextPanel: () => void;
    onSetVideoPlaying: (playing: boolean) => void;

    onGenerateAudio: () => void;
    onGenerateVideo: (model: string) => void;
    onPlayAudio: () => void;

    // Panel actions
    onRegenerateImage?: () => void;
    isRegeneratingImage?: boolean;
    onDeletePanel?: () => Promise<void>;
    isDeletingPanel?: boolean;
    generationProgress?: number;
    previewImageUrl?: string | null;
}

export function PanelPreviewCard({
    panel,
    previousPanel,
    panelIndex,
    totalPanels,
    aspectRatio,
    isGenerating,
    regeneratingPanel,
    isVideoPlaying,
    generatingAudioPanel,
    generatingVideoPanel,
    selectedGenerationModel,
    generationProgress,
    previewImageUrl = null,
    onPrevPanel,
    onNextPanel,
    onSetVideoPlaying,
    onGenerateAudio,
    onGenerateVideo,
    onPlayAudio,
    onRegenerateImage,
    isRegeneratingImage = false,
    onDeletePanel,
    isDeletingPanel = false,
}: PanelPreviewCardProps) {
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const dragStateRef = useRef<{ startX: number; startY: number; startXPercent: number; startYPercent: number } | null>(null);
    const [toolbarPos, setToolbarPos] = useState({ x: 50, y: 88 });
    const hasImage = !!panel?.imageUrl;
    const hasAudio = !!panel?.audioUrl;
    const hasVideo = !!panel?.videoUrl;
    const displayImageUrl = previewImageUrl || panel?.imageUrl;
    const hasDisplayImage = !!displayImageUrl;
    const isEndFramePreview = !!previewImageUrl;
    const normalizedAspectRatio = aspectRatio?.includes(":") ? aspectRatio.replace(":", "/") : aspectRatio;
    const previewAspectRatio = normalizedAspectRatio || "16/9";
    const isContinuation = panel ? isContinuationChain(panel, previousPanel || undefined) : false;
    const willSegmentChain = panel && selectedGenerationModel
        ? willTriggerChainGeneration(panel, selectedGenerationModel)
        : false;
    const segmentChainTooltip = panel && selectedGenerationModel
        ? getChainGenerationTooltip(panel, selectedGenerationModel)
        : "";

    // Calculate SFX presence
    const hasSfx = (() => {
        try {
            if (!panel?.soundDesignSpec) return false;
            const spec = typeof panel.soundDesignSpec === 'string' ? JSON.parse(panel.soundDesignSpec) : panel.soundDesignSpec;
            return (spec.bgm?.trackId && spec.bgm.action === 'start') || spec.soundEffects?.some((s: any) => s.trackId);
        } catch {
            return false;
        }
    })();

    const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

    const handleToolbarPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        dragStateRef.current = {
            startX: event.clientX,
            startY: event.clientY,
            startXPercent: toolbarPos.x,
            startYPercent: toolbarPos.y,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        event.preventDefault();
    };

    const handleToolbarPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!containerRef.current || !dragStateRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const deltaX = event.clientX - dragStateRef.current.startX;
        const deltaY = event.clientY - dragStateRef.current.startY;
        const startX = (dragStateRef.current.startXPercent / 100) * rect.width;
        const startY = (dragStateRef.current.startYPercent / 100) * rect.height;
        const nextX = clamp(((startX + deltaX) / rect.width) * 100, 5, 95);
        const nextY = clamp(((startY + deltaY) / rect.height) * 100, 8, 95);
        setToolbarPos({ x: nextX, y: nextY });
    };

    const handleToolbarPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
        if (dragStateRef.current) {
            dragStateRef.current = null;
        }
        event.currentTarget.releasePointerCapture(event.pointerId);
    };

    if (!panel) return null;

    return (
        <div ref={containerRef} className="relative w-full h-full flex items-center justify-center">
            {hasDisplayImage ? (
                <div
                    className="relative w-full max-w-full max-h-full bg-black"
                    style={{ aspectRatio: previewAspectRatio }}
                >
                    {/* Video Player Overlay */}
                    {isVideoPlaying && panel.videoUrl ? (
                        <div className="absolute inset-0 z-20 bg-black flex items-center justify-center rounded-lg overflow-hidden">
                            <video
                                src={panel.videoUrl}
                                className="w-full h-full object-contain"
                                controls
                                autoPlay
                                onEnded={() => onSetVideoPlaying(false)}
                            />
                            <button
                                className="absolute top-4 right-4 p-2 bg-black/50 text-white rounded-full hover:bg-black/70 backdrop-blur-sm transition-colors"
                                onClick={() => onSetVideoPlaying(false)}
                            >
                                <XCircle className="h-5 w-5" />
                            </button>
                        </div>
                    ) : (
                        <>
                            <Image
                                src={displayImageUrl}
                                alt={`Panel ${panel.order + 1} `}
                                fill
                                className="object-contain object-bottom"
                                sizes="(max-width: 768px) 100vw, 60vw"
                                priority
                            />
                            {isEndFramePreview && (
                                <div className="absolute bottom-2 left-2 z-10">
                                    <Badge
                                        variant="secondary"
                                        className="bg-black/80 text-white border-white/20 hover:bg-black/80 hover:text-white"
                                    >
                                        预览：结束帧
                                    </Badge>
                                </div>
                            )}
                            {/* Regenerating overlay */}
                            {regeneratingPanel === panel.id && (
                                <div className="absolute inset-0 bg-background/50 backdrop-blur-sm flex items-center justify-center">
                                    <div className="flex flex-col items-center gap-2">
                                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            ) : (
                <div className="h-[320px] aspect-[3/4] rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-3 bg-muted/20">
                    {regeneratingPanel === panel.id || isGenerating ? (
                        <>
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                            <p className="text-sm text-muted-foreground animate-pulse">正在生成画面...</p>
                        </>
                    ) : (
                        <>
                            <LayoutGrid className="h-10 w-10 text-muted-foreground/30" />
                            <p className="text-sm text-muted-foreground">待生成</p>
                        </>
                    )}
                </div>
            )}
            {/* Panel info overlay */}
            {panel.imageUrl && (
                <div className="absolute top-2 left-2 z-20 flex flex-wrap gap-2 max-w-[90%]">
                    <Badge
                        variant="secondary"
                        className="bg-black/80 text-white border-white/20 hover:bg-black/80 hover:text-white"
                        title="分镜编号"
                    >
                        #{panel.order + 1}
                    </Badge>

                    {/* Extension Badge */}
                    {isContinuation && panel.previousPanelId && (
                        <Badge
                            variant="secondary"
                            className="bg-orange-600/80 text-white border-orange-400/30 hover:bg-orange-600/90 gap-1 px-1.5"
                            title="延续分镜链"
                        >
                            <GitBranch className="h-3 w-3 rotate-90" />
                            <span className="text-[10px]">延</span>
                        </Badge>
                    )}

                    {willSegmentChain && (
                        <Badge
                            variant="secondary"
                            className="bg-cyan-600/80 text-white border-cyan-400/30 hover:bg-cyan-600/90 gap-1 px-1.5"
                            title={segmentChainTooltip}
                        >
                            <Link className="h-3 w-3" />
                            <span className="text-[10px]">段</span>
                        </Badge>
                    )}

                    {/* Continuity Badge */}
                    {panel.transitionType && ['fade', 'dissolve', 'wipe'].includes(panel.transitionType) && (
                        <Badge
                            variant="secondary"
                            className="bg-indigo-600/80 text-white border-indigo-400/30 hover:bg-indigo-600/90 gap-1 px-1.5"
                            title={`过渡效果: ${panel.transitionType}`}
                        >
                            <Link2 className="h-3 w-3" />
                            <span className="text-[10px] capitalize">{panel.transitionType}</span>
                        </Badge>
                    )}

                    <Badge
                        variant="secondary"
                        className={`border gap-1 hover:text-white ${hasImage ? "bg-blue-600 text-white border-blue-400/60 hover:bg-blue-600" : "bg-black/80 text-white/70 border-white/20 hover:bg-black/80"}`}
                        title={hasImage ? "已生成图像" : "未生成图像"}
                    >
                        <ImageIcon className="h-3 w-3" />
                        <span className="text-[10px]">图</span>
                    </Badge>
                    <Badge
                        variant="secondary"
                        className={`border gap-1 hover:text-white ${hasAudio ? "bg-purple-600 text-white border-purple-400/60 hover:bg-purple-600" : "bg-black/80 text-white/70 border-white/20 hover:bg-black/80"}`}
                        title={hasAudio ? "已生成配音" : "未生成配音"}
                    >
                        <Music className="h-3 w-3" />
                        <span className="text-[10px]">音</span>
                    </Badge>
                    <Badge
                        variant="secondary"
                        className={`border gap-1 hover:text-white ${hasSfx ? "bg-amber-600 text-white border-amber-400/60 hover:bg-amber-600" : "bg-black/80 text-white/70 border-white/20 hover:bg-black/80"}`}
                        title={hasSfx ? "已生成音效" : "未生成音效"}
                    >
                        <Volume2 className="h-3 w-3" />
                        <span className="text-[10px]">效</span>
                    </Badge>
                    <Badge
                        variant="secondary"
                        className={`border gap-1 hover:text-white ${hasVideo ? "bg-green-600 text-white border-green-400/60 hover:bg-green-600" : "bg-black/80 text-white/70 border-white/20 hover:bg-black/80"}`}
                        title={hasVideo ? "已生成视频" : "未生成视频"}
                    >
                        <Video className="h-3 w-3" />
                        <span className="text-[10px]">视</span>
                    </Badge>
                </div>
            )}

            {/* Navigation arrows */}
            {totalPanels > 1 && (
                <>
                    <button
                        onClick={onPrevPanel}
                        disabled={panelIndex === 0}
                        className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-background/10 backdrop-blur-md hover:bg-background/20 border border-white/10 text-foreground flex items-center justify-center disabled:opacity-0 transition-all hover:scale-105 active:scale-95 z-10"
                    >
                        <ChevronLeft className="h-6 w-6" />
                    </button>
                    <button
                        onClick={onNextPanel}
                        disabled={panelIndex === totalPanels - 1}
                        className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-background/10 backdrop-blur-md hover:bg-background/20 border border-white/10 text-foreground flex items-center justify-center disabled:opacity-0 transition-all hover:scale-105 active:scale-95 z-10"
                    >
                        <ChevronRight className="h-6 w-6" />
                    </button>
                </>
            )}

            {/* Floating Media Toolbar */}
            {panel.imageUrl && (
                <div
                    className="absolute flex items-center gap-2 p-1.5 rounded-full bg-black/80 backdrop-blur-md border border-white/10 shadow-2xl z-20 animate-in slide-in-from-bottom-4 fade-in duration-300"
                    style={{ left: `${toolbarPos.x}%`, top: `${toolbarPos.y}%`, transform: "translate(-50%, -50%)" }}
                >
                    <div
                        className="h-8 w-6 rounded-full bg-white/10 text-white/70 flex items-center justify-center cursor-move touch-none"
                        title="拖动移动控制条"
                        onPointerDown={handleToolbarPointerDown}
                        onPointerMove={handleToolbarPointerMove}
                        onPointerUp={handleToolbarPointerUp}
                        onPointerCancel={handleToolbarPointerUp}
                    >
                        <GripVertical className="h-3.5 w-3.5" />
                    </div>

                    {/* Regenerate Image Control */}
                    {onRegenerateImage && (
                        <>
                            <div className="flex items-center">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 rounded-full text-white/70 hover:bg-white/20 hover:text-white"
                                    onClick={onRegenerateImage}
                                    disabled={isRegeneratingImage}
                                    title="重新生成画面"
                                >
                                    {isRegeneratingImage ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <ImageIcon className="h-3.5 w-3.5" />
                                    )}
                                </Button>
                            </div>
                            <div className="h-4 w-[1px] bg-white/20" />
                        </>
                    )}

                    {/* Audio Control */}
                    {panel.audioUrl ? (
                        <div className="flex items-center">
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-full text-white hover:bg-white/20 hover:text-white"
                                onClick={onPlayAudio}
                                title="播放配音"
                            >
                                <Volume2 className="h-4 w-4 fill-current" />
                            </Button>
                            <div className="h-4 w-[1px] bg-white/20 mx-1" />
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-full text-white/70 hover:bg-white/20 hover:text-white"
                                onClick={onGenerateAudio}
                                disabled={generatingAudioPanel === panel.id}
                                title="重新生成配音"
                            >
                                {generatingAudioPanel === panel.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <RotateCcw className="h-3.5 w-3.5" />
                                )}
                            </Button>
                        </div>
                    ) : (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-3 rounded-full text-white hover:bg-white/20 hover:text-white gap-1.5 font-normal"
                            onClick={onGenerateAudio}
                            disabled={generatingAudioPanel === panel.id}
                            title="生成配音"
                        >
                            {generatingAudioPanel === panel.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Music className="h-3.5 w-3.5" />
                            )}
                            配音
                        </Button>
                    )}

                    <div className="h-4 w-[1px] bg-white/20" />



                    {/* Video Control */}
                    {panel.videoUrl ? (
                        <div className="flex items-center">
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-full text-white hover:bg-white/20 hover:text-white"
                                onClick={() => onSetVideoPlaying(true)}
                                title="播放视频"
                            >
                                <Play className="h-4 w-4 fill-current" />
                            </Button>
                            <div className="h-4 w-[1px] bg-white/20 mx-1" />



                            {/* Progress Ring / Percentage for Chain Task */}
                            {generatingVideoPanel === panel.id && generationProgress !== undefined && generationProgress > 0 && (
                                <div className="absolute -bottom-2 w-full text-center">
                                    <span className="text-[9px] text-white/80 font-mono">{generationProgress}%</span>
                                </div>
                            )}

                            <button
                                className="p-2 rounded-full hover:bg-white/10 transition-colors"
                                onClick={() => onGenerateVideo(selectedGenerationModel)}
                                disabled={generatingVideoPanel === panel.id || isGenerating}
                                title={`重新生成视频(${selectedGenerationModel.startsWith('volcengine') ? 'AI' : '动效'})${generationProgress ? ` ${generationProgress}%` : ''}`}
                            >
                                {generatingVideoPanel === panel.id ? (
                                    <div className="relative">
                                        <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                                    </div>
                                ) : (
                                    <RotateCcw className="h-3.5 w-3.5 text-white" />
                                )}
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center relative">
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 rounded-full px-3 text-white hover:bg-white/20 hover:text-white gap-1.5 font-normal"
                                onClick={() => onGenerateVideo(selectedGenerationModel)}
                                disabled={generatingVideoPanel === panel.id || isGenerating}
                                title={`生成视频(${selectedGenerationModel.startsWith('volcengine') ? 'AI' : '动效'})${generationProgress ? ` ${generationProgress}%` : ''}`}
                            >
                                {generatingVideoPanel === panel.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Video className="h-3.5 w-3.5" />
                                )}
                                {generatingVideoPanel === panel.id && generationProgress !== undefined && generationProgress > 0
                                    ? `生成中 ${generationProgress}%`
                                    : "生成视频"
                                }
                            </Button>


                        </div>
                    )}

                    {/* Delete Panel Control */}
                    {onDeletePanel && (
                        <>
                            <div className="h-4 w-[1px] bg-white/20" />
                            <div className="flex items-center">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 rounded-full text-white/50 hover:bg-red-500/20 hover:text-red-400"
                                    onClick={() => setShowDeleteDialog(true)}
                                    disabled={isDeletingPanel}
                                    title="删除分镜"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Delete confirmation dialog */}
            {onDeletePanel && (
                <ConfirmDialog
                    open={showDeleteDialog}
                    onClose={() => setShowDeleteDialog(false)}
                    onConfirm={async () => {
                        await onDeletePanel();
                        setShowDeleteDialog(false);
                    }}
                    title="删除分镜"
                    message={`确定要删除分镜 #${panel.order + 1} 吗？此操作无法撤销。`}
                    confirmText="删除"
                    cancelText="取消"
                    variant="destructive"
                    isLoading={isDeletingPanel}
                />
            )}
        </div>
    );
}
