"use client";

import Image from "next/image";
import { Button, Badge, ConfirmDialog, useToast } from "@/components/ui";
import {
    Loader2, ChevronLeft, ChevronRight,
    LayoutGrid, XCircle, Link2, Link, Wand2,
    Eye, EyeOff, ImageIcon, Music, Volume2, Video
} from "lucide-react";
import { useState, useRef } from "react";
import { FloatingMediaToolbar } from './FloatingMediaToolbar';
import { PanelScriptEditor } from './PanelScriptEditor';
import type { Panel } from "@/types/episode";
import { willTriggerChainGeneration, getChainGenerationTooltip } from "@/lib/video/modelCapabilities";
import { resolvePanelAudioUrl } from "@/lib/panels/audioUtils";
import { normalizeMediaUrl } from "@/lib/utils/pathUtils";
import { DryRunDialog } from "@/components/common/DryRunDialog";

interface PanelPreviewCardProps {
    // Panel data
    panel: Panel | undefined;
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
    onPanelChange?: (field: string, value: string, targetPanelId?: string) => void;
    onSavePanel?: (manual?: boolean) => Promise<void>;
    hasUnsavedChanges?: boolean;
    isSaving?: boolean;
    onEnhanceAction?: () => void;
    isEnhancingAction?: boolean;
}

export function PanelPreviewCard({
    panel,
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
    onPanelChange,
    onSavePanel,
    hasUnsavedChanges = false,
    isSaving = false,
    onEnhanceAction,
    isEnhancingAction = false,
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
    const { error: toastError, success: toastSuccess } = useToast();
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [isScriptEditorOpen, setIsScriptEditorOpen] = useState(false);
    const [isSummaryVisible, setIsSummaryVisible] = useState(false);

    // Dry Run State
    const [isDryRunOpen, setIsDryRunOpen] = useState(false);
    const [dryRunData, setDryRunData] = useState<any>(null);
    const [isDryRunLoading, setIsDryRunLoading] = useState(false);

    const containerRef = useRef<HTMLDivElement>(null);
    const dragStateRef = useRef<{ startX: number; startY: number; startXPercent: number; startYPercent: number } | null>(null);
    const [toolbarPos, setToolbarPos] = useState({ x: 50, y: 82 });
    const hasImage = !!panel?.imageUrl;
    const resolvedAudioUrl = panel ? resolvePanelAudioUrl(panel) : null;
    const hasAudio = !!resolvedAudioUrl;
    const hasVideo = !!panel?.videoUrl;
    const displayImageUrl = previewImageUrl || panel?.imageUrl;
    const hasDisplayImage = !!displayImageUrl;
    const isKeyframePreview = !!previewImageUrl;
    const normalizedAspectRatio = aspectRatio?.includes(":") ? aspectRatio.replace(":", "/") : aspectRatio;
    const previewAspectRatio = normalizedAspectRatio || "16/9";
    const willSegmentChain = panel && selectedGenerationModel
        ? willTriggerChainGeneration(panel, selectedGenerationModel)
        : false;
    const segmentChainTooltip = panel && selectedGenerationModel
        ? getChainGenerationTooltip(panel, selectedGenerationModel)
        : "";
    const scriptRows = [
        { label: "动作", value: panel?.action },
        { label: "对白", value: panel?.dialogue },
        { label: "旁白", value: panel?.narration },
        { label: "情绪", value: panel?.emotion },
        {
            label: "机位",
            value: [panel?.cameraType, panel?.cameraAngle].filter(Boolean).join(" / ") || null,
        },
    ].filter((row) => row.value && String(row.value).trim().length > 0);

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
        const maxX = isSummaryVisible ? 60 : 95;
        const maxY = isSummaryVisible ? 84 : 95;
        const nextX = clamp(((startX + deltaX) / rect.width) * 100, 5, maxX);
        const nextY = clamp(((startY + deltaY) / rect.height) * 100, 8, maxY);
        setToolbarPos({ x: nextX, y: nextY });
    };

    const handleToolbarPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
        if (dragStateRef.current) {
            dragStateRef.current = null;
        }
        event.currentTarget.releasePointerCapture(event.pointerId);
    };

    const handleDryRun = async (type: 'image' | 'video') => {
        if (!panel || !panel.episodeId) return;
        setIsDryRunOpen(true);
        setIsDryRunLoading(true);
        setDryRunData(null);

        try {
            let url = '';
            let body = {};

            if (type === 'image') {
                url = `/api/episodes/${panel.episodeId}/panels/generate`;
                body = {
                    panelId: panel.id,
                    dryRun: true
                };
            } else {
                url = `/api/episodes/${panel.episodeId}/shots/generate`;
                body = {
                    panelId: panel.id,
                    dryRun: true,
                    model: selectedGenerationModel
                };
            }

            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || 'Dry run failed');
            }

            const data = await res.json();

            // Normalize result for Dialog
            if (type === 'video' && data.results && data.results[0]) {
                setDryRunData(data.results[0]);
            } else {
                setDryRunData(data);
            }

        } catch (error) {
            console.error("Dry run error:", error);
            setDryRunData({ error: (error as Error).message });
            toastError("Dry Run Failed: " + (error as Error).message);
        } finally {
            setIsDryRunLoading(false);
        }
    };

    const handleRealRun = async (dryRunDataResult: any) => {
        if (!panel || !panel.episodeId) return;

        setIsDryRunLoading(true); // Keep loading state or show some indicator
        setIsDryRunOpen(false);   // Close dialog as we are now running for real

        try {
            // We need to call the same API but with dryRun: false and custom overrides
            // Note: dryRunDataResult structure matches DryRunResult interface
            const url = `/api/episodes/${panel.episodeId}/panels/generate`;
            const body = {
                panelId: panel.id,
                dryRun: false,
                customPrompt: dryRunDataResult.prompt,
                customReferenceImages: dryRunDataResult.referenceImages
            };

            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || 'Generation failed');
            }

            // Success toast is handled by generation list watcher or just indicate started
            // The panel card usually updates when it sees 'generating' state from backend or poller
            // We might need to trigger a refresh or let the socket/poller handle it
            // Current logic usually relies on optimistic UI or poller.
            // Usually `onGenerateXXX` sets some state, but here we are calling API directly.
            // We should probably rely on the parent or context to update.
            // Success toast
            toastSuccess("已开始使用自定义配置生成图片 (Generation started)");

        } catch (error) {
            console.error("Real run error:", error);
            toastError("Generation Failed: " + (error as Error).message);
        } finally {
            setIsDryRunLoading(false);
        }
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
                                src={normalizeMediaUrl(panel.videoUrl) || panel.videoUrl}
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
                            {isKeyframePreview && (
                                <div className="absolute bottom-2 right-2 z-10">
                                    <Badge
                                        variant="secondary"
                                        className="bg-black/80 text-white border-white/20 hover:bg-black/80 hover:text-white"
                                    >
                                        预览：关键帧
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
                            {isSummaryVisible && (
                                <div className="absolute top-2 right-3 z-20 max-w-[38%]">
                                    <div className="rounded-lg border border-white/15 bg-black/60 backdrop-blur px-3 py-2 text-white shadow-lg">
                                        <div className="flex items-center justify-between mb-1">
                                            <div className="text-[10px] uppercase tracking-wider text-white/70">剧本摘要</div>
                                            <button
                                                type="button"
                                                className="text-white/60 hover:text-white transition-colors"
                                                onClick={() => setIsSummaryVisible(false)}
                                                aria-label="隐藏剧本摘要"
                                                title="隐藏剧本摘要"
                                            >
                                                <EyeOff className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                        {scriptRows.length > 0 ? (
                                            <div className="space-y-1 text-[11px] leading-snug">
                                                {scriptRows.map((row) => (
                                                    <div key={row.label} className="flex items-start gap-2">
                                                        <span className="text-white/60 shrink-0 w-8">{row.label}</span>
                                                        <span className="text-white/90">{row.value}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="text-[11px] text-white/60">暂无剧本内容</div>
                                        )}
                                        <div className="mt-2 flex items-center justify-end" />
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            ) : (
                <div className="flex flex-col items-center gap-3">
                    <div className="h-[240px] aspect-[3/4] rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2 bg-muted/20">
                        {regeneratingPanel === panel.id || isGenerating ? (
                            <>
                                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                                <p className="text-xs text-muted-foreground animate-pulse">正在生成画面...</p>
                            </>
                        ) : (
                            <>
                                <div className="flex flex-col items-center gap-1.5">
                                    <LayoutGrid className="h-8 w-8 text-muted-foreground/30" />
                                    <p className="text-xs text-muted-foreground">待生成</p>
                                </div>
                                {onRegenerateImage && (
                                    <Button
                                        size="sm"
                                        onClick={onRegenerateImage}
                                        onContextMenu={(e) => {
                                            e.preventDefault();
                                            handleDryRun('image');
                                        }}
                                        disabled={isRegeneratingImage || isGenerating}
                                        className="gap-1.5 mt-1.5 text-xs h-7"
                                        title="立即生成 (右键预览)"
                                    >
                                        <Wand2 className="h-3 w-3" />
                                        立即生成
                                    </Button>
                                )}
                            </>
                        )}
                    </div>
                    <div className="w-[min(480px,90vw)] rounded-xl border border-border/60 bg-background/80 backdrop-blur px-3 py-2 shadow-sm">
                        <div className="flex items-center justify-between mb-1.5">
                            <div className="text-[11px] text-muted-foreground">剧本预览</div>
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-5 px-1.5 text-[10px]"
                                    onClick={() => setIsSummaryVisible((prev) => !prev)}
                                >
                                    {isSummaryVisible ? (
                                        <>
                                            <EyeOff className="h-2.5 w-2.5 mr-0.5" />
                                            隐藏
                                        </>
                                    ) : (
                                        <>
                                            <Eye className="h-2.5 w-2.5 mr-0.5" />
                                            显示
                                        </>
                                    )}
                                </Button>
                            </div>
                        </div>
                        {isSummaryVisible ? (
                            scriptRows.length > 0 ? (
                                <div className="space-y-1.5 text-xs">
                                    {scriptRows.map((row) => (
                                        <div key={row.label} className="flex items-start gap-1.5">
                                            <span className="text-[10px] text-muted-foreground shrink-0 w-7">{row.label}</span>
                                            <span className="leading-relaxed text-foreground/90 text-xs">{row.value}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-xs text-muted-foreground">暂无剧本内容</div>
                            )
                        ) : (
                            <div className="text-sm text-muted-foreground">剧本摘要已隐藏</div>
                        )}
                    </div>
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
                        className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-background/10 backdrop-blur-md hover:bg-background/20 border border-white/10 text-foreground flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-all hover:scale-105 active:scale-95 z-40"
                    >
                        <ChevronLeft className="h-6 w-6" />
                    </button>
                    <button
                        onClick={onNextPanel}
                        disabled={panelIndex === totalPanels - 1}
                        className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-background/10 backdrop-blur-md hover:bg-background/20 border border-white/10 text-foreground flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-all hover:scale-105 active:scale-95 z-40"
                    >
                        <ChevronRight className="h-6 w-6" />
                    </button>
                </>
            )}

            {/* Floating Media Toolbar */}
            {panel.imageUrl && (
                <FloatingMediaToolbar
                    panel={panel}
                    toolbarPos={toolbarPos}
                    onPointerDown={handleToolbarPointerDown}
                    onPointerMove={handleToolbarPointerMove}
                    onPointerUp={handleToolbarPointerUp}

                    onRegenerateImage={onRegenerateImage}
                    isRegeneratingImage={isRegeneratingImage}

                    onEnhanceAction={onEnhanceAction}
                    isEnhancingAction={isEnhancingAction}

                    resolvedAudioUrl={resolvedAudioUrl}
                    generatingAudioPanel={generatingAudioPanel}
                    onGenerateAudio={onGenerateAudio}

                    onSetVideoPlaying={onSetVideoPlaying}
                    generatingVideoPanel={generatingVideoPanel}
                    generationProgress={generationProgress}
                    selectedGenerationModel={selectedGenerationModel}
                    onGenerateVideo={onGenerateVideo}
                    isGenerating={isGenerating}

                    onDeletePanel={onDeletePanel}
                    isDeletingPanel={isDeletingPanel}
                    setShowDeleteDialog={setShowDeleteDialog}

                    isSummaryVisible={isSummaryVisible}
                    onToggleSummary={() => setIsSummaryVisible((prev) => !prev)}

                    handleDryRun={handleDryRun}
                    onOpenScriptEditor={() => setIsScriptEditorOpen(true)}
                />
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

            <PanelScriptEditor
                isOpen={isScriptEditorOpen}
                onOpenChange={setIsScriptEditorOpen}
                panel={panel}
                onPanelChange={onPanelChange}
                onSavePanel={onSavePanel}
                hasUnsavedChanges={hasUnsavedChanges}
                isSaving={isSaving}
            />

            <DryRunDialog
                open={isDryRunOpen}
                onOpenChange={setIsDryRunOpen}
                data={dryRunData}
                isLoading={isDryRunLoading}
                onRun={handleRealRun}
            />
        </div>
    );
}
