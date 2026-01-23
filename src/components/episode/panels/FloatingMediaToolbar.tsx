"use client";

import { Button } from "@/components/ui/Button";
import {
    Loader2, Music, Video, RotateCcw,
    Sparkles, Volume2, ImageIcon, Trash2, GripVertical, Edit2, Play, Eye, EyeOff
} from "lucide-react";
import type { Panel } from "@/types/episode";
import { useAudioSettings } from "@/hooks/useAudioSettings";

interface FloatingMediaToolbarProps {
    panel: Panel;
    toolbarPos: { x: number; y: number };

    // Drag handlers
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
    onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => void;

    // Actions & State
    onRegenerateImage?: () => void;
    isRegeneratingImage: boolean;

    onEnhanceAction?: () => void;
    isEnhancingAction: boolean;

    resolvedAudioUrl: string | null;
    generatingAudioPanel: string | null;
    onGenerateAudio: () => void;

    onSetVideoPlaying: (playing: boolean) => void;
    generatingVideoPanel: string | null;
    generationProgress?: number;
    selectedGenerationModel: string;
    onGenerateVideo: (model: string) => void;
    isGenerating: boolean;

    onDeletePanel?: () => void;
    isDeletingPanel: boolean;
    setShowDeleteDialog: (show: boolean) => void;

    isSummaryVisible: boolean;
    onToggleSummary: () => void;

    handleDryRun: (type: 'image' | 'video') => void;
    onOpenScriptEditor: () => void;
}

export function FloatingMediaToolbar({
    panel,
    toolbarPos,
    onPointerDown,
    onPointerMove,
    onPointerUp,

    onRegenerateImage,
    isRegeneratingImage,
    onEnhanceAction,
    isEnhancingAction,

    resolvedAudioUrl,
    generatingAudioPanel,
    onGenerateAudio,

    onSetVideoPlaying,
    generatingVideoPanel,
    generationProgress,
    selectedGenerationModel,
    onGenerateVideo,
    isGenerating,

    onDeletePanel,
    isDeletingPanel,
    setShowDeleteDialog,

    isSummaryVisible,
    onToggleSummary,

    handleDryRun,
    onOpenScriptEditor
}: FloatingMediaToolbarProps) {
    const { audioEnabled } = useAudioSettings();
    
    if (!panel.imageUrl) return null;

    return (
        <div
            className="absolute flex items-center gap-2 p-1.5 rounded-full bg-black/80 backdrop-blur-md border border-white/10 shadow-2xl z-20 animate-in slide-in-from-bottom-4 fade-in duration-300"
            style={{ left: `${toolbarPos.x}%`, top: `${toolbarPos.y}%`, transform: "translate(-50%, -50%)" }}
        >
            <div
                className="h-8 w-6 rounded-full bg-white/10 text-white/70 flex items-center justify-center cursor-move touch-none"
                title="拖动移动控制条"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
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
                            onContextMenu={(e) => {
                                e.preventDefault();
                                handleDryRun('image');
                            }}
                            disabled={isRegeneratingImage}
                            title="重新生成画面 (右键预览)"
                        >
                            {isRegeneratingImage ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <ImageIcon className="h-3.5 w-3.5" />
                            )}
                        </Button>
                    </div>
                    {onEnhanceAction && (
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-full text-white/80 hover:bg-white/20 hover:text-white"
                            onClick={onEnhanceAction}
                            disabled={isEnhancingAction}
                            title="细节增强"
                        >
                            {isEnhancingAction ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Sparkles className="h-3.5 w-3.5" />
                            )}
                        </Button>
                    )}
                    <div className="h-4 w-[1px] bg-white/20" />
                </>
            )}

            {/* Audio Control - Only show when audio is enabled */}
            {audioEnabled && (
                <>
                    {resolvedAudioUrl ? (
                        <div className="flex items-center">
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-full text-white hover:bg-white/20 hover:text-white"
                                onClick={() => {
                                    if (!resolvedAudioUrl) return;
                                    const audio = new Audio(resolvedAudioUrl);
                                    audio.play();
                                }}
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
                            size="icon"
                            className="h-8 w-8 rounded-full text-white hover:bg-white/20 hover:text-white"
                            onClick={onGenerateAudio}
                            disabled={generatingAudioPanel === panel.id}
                            title="生成配音"
                            aria-label="生成配音"
                        >
                            {generatingAudioPanel === panel.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Music className="h-3.5 w-3.5" />
                            )}
                        </Button>
                    )}
                </>
            )}

            <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full text-white/70 hover:bg-white/20 hover:text-white"
                onClick={onOpenScriptEditor}
                title="编辑剧本"
            >
                <Edit2 className="h-3.5 w-3.5" />
            </Button>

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
                        onContextMenu={(e) => {
                            e.preventDefault();
                            handleDryRun('video');
                        }}
                        disabled={generatingVideoPanel === panel.id || isGenerating}
                        title={`重新生成视频(${selectedGenerationModel.startsWith('volcengine') ? 'AI' : '动效'})${generationProgress ? ` ${generationProgress}%` : ''} (右键预览)`}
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
                        size="icon"
                        className="h-8 w-8 rounded-full text-white hover:bg-white/20 hover:text-white"
                        onClick={() => onGenerateVideo(selectedGenerationModel)}
                        onContextMenu={(e) => {
                            e.preventDefault();
                            handleDryRun('video');
                        }}
                        disabled={generatingVideoPanel === panel.id || isGenerating}
                        title={`生成视频(${selectedGenerationModel.startsWith('volcengine') ? 'AI' : '动效'})${generationProgress ? ` ${generationProgress}%` : ''} (右键预览)`}
                    >
                        {generatingVideoPanel === panel.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                            <Video className="h-3.5 w-3.5" />
                        )}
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
            <>
                <div className="h-4 w-[1px] bg-white/20" />
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-full text-white/70 hover:bg-white/20 hover:text-white"
                    onClick={onToggleSummary}
                    title={isSummaryVisible ? "隐藏剧本摘要" : "显示剧本摘要"}
                >
                    {isSummaryVisible ? (
                        <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                        <Eye className="h-3.5 w-3.5" />
                    )}
                </Button>
            </>
        </div>
    );
}
