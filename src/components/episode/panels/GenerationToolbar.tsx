"use client";

import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui";
import {
    Loader2, Wand2, Image as ImageIcon,
    Music, Video, RotateCcw, CheckSquare, Square, Trash2 as TrashIcon, ChevronDown
} from "lucide-react";
import type { Panel } from "@/types/episode";
import { useAudioSettings } from "@/hooks/useAudioSettings";
import { getSmartAdjustScope, getSmartAdjustScopeLabel, getEffectiveAudioEnabled } from "@/lib/audio/utils";

interface GenerationToolbarProps {
    // State
    panels: Panel[];
    isGenerating: boolean;
    isBatchOperating: boolean;
    isBatchMode: boolean;
    selectedPanelIds: Set<string>;
    currentGeneratingPanelOrder: number | null;
    batchProgress: { current: number; total: number; type: string };
    isAnalyzingVideo: boolean;
    hasRejectedPanels: boolean;
    rejectedPanelsCount: number;

    // Handlers
    onBatchGenerate: (type: 'image' | 'audio' | 'video', mode: 'fill' | 'force') => void;
    onSmartVideoAdjust: (scope?: "all" | "video" | "audio") => void;
    onRetryRejectedPanels: () => void;
    onToggleBatchMode: () => void;
    onToggleSelectAll: () => void;
    onBatchDelete: () => void;
}

export function GenerationToolbar({
    panels,
    isGenerating,
    isBatchOperating,
    isBatchMode,
    selectedPanelIds,
    currentGeneratingPanelOrder,
    batchProgress,
    isAnalyzingVideo,
    hasRejectedPanels,
    rejectedPanelsCount,
    onBatchGenerate,
    onSmartVideoAdjust,
    onRetryRejectedPanels,
    onToggleBatchMode,
    onToggleSelectAll,
    onBatchDelete,
}: GenerationToolbarProps) {
    const { audioEnabled, isLoading } = useAudioSettings();
    // Use effective audio enabled status to handle loading state
    const effectiveAudioEnabled = getEffectiveAudioEnabled(audioEnabled, isLoading);
    
    if (panels.length === 0) return null;

    return (
        <div className="flex items-center gap-2">
            {/* Retry rejected panels button */}
            {hasRejectedPanels && (
                <Button
                    onClick={onRetryRejectedPanels}
                    disabled={isGenerating}
                    size="sm"
                    variant="outline"
                    className="gap-1.5 h-8 text-orange-600 border-orange-300 hover:bg-orange-50"
                    title={`重试 ${rejectedPanelsCount} 个失败的分镜`}
                >
                    <RotateCcw className="h-3.5 w-3.5" />
                    重试失败 ({rejectedPanelsCount})
                </Button>
            )}

            {/* Batch mode toggle */}
            <Button
                onClick={onToggleBatchMode}
                variant={isBatchMode ? "default" : "outline"}
                size="sm"
                className="gap-1.5 h-8"
                title={isBatchMode ? "退出批量模式" : "进入批量模式"}
            >
                {isBatchMode ? (
                    <>
                        <CheckSquare className="h-3.5 w-3.5" />
                        批量模式 ({selectedPanelIds.size}/{panels.length})
                    </>
                ) : (
                    <>
                        <Square className="h-3.5 w-3.5" />
                        批量模式
                    </>
                )}
            </Button>

            {/* Batch mode: Select All / Deselect All */}
            {isBatchMode && (
                <Button
                    onClick={onToggleSelectAll}
                    variant="outline"
                    size="sm"
                    className="gap-1.5 h-8"
                    title={selectedPanelIds.size === panels.length ? "取消全选" : "全选"}
                >
                    {selectedPanelIds.size === panels.length ? "取消全选" : "全选"}
                </Button>
            )}

            {/* Generate Images (Fill) */}
            <Button
                onClick={() => onBatchGenerate('image', 'fill')}
                disabled={isGenerating || (isBatchMode && selectedPanelIds.size === 0)}
                size="sm"
                className="gap-1.5 h-8"
                title={isBatchMode ? `顺序生成 ${selectedPanelIds.size} 个分镜图片（依赖上一张，按顺序执行）` : "顺序生成所有分镜图片（依赖上一张，按顺序执行）"}
            >
                {isGenerating ? (
                    <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        {currentGeneratingPanelOrder ? `生成中 #${currentGeneratingPanelOrder}` : "生成中..."}
                    </>
                ) : (
                    <>
                        <ImageIcon className="h-3.5 w-3.5" />
                        顺序生成{isBatchMode && selectedPanelIds.size < panels.length ? ` (${selectedPanelIds.size})` : ""}
                    </>
                )}
            </Button>

            {/* AI Director */}
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        disabled={isAnalyzingVideo || (isBatchMode && selectedPanelIds.size === 0)}
                        variant="outline"
                        size="sm"
                        className="gap-1.5 h-8"
                        title="AI智能规划镜头参数与音频"
                    >
                        <span className="flex items-center">
                            {isAnalyzingVideo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                        </span>
                        AI导演
                        <ChevronDown className="h-3 w-3 text-muted-foreground/70" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onSmartVideoAdjust(getSmartAdjustScope(effectiveAudioEnabled, "all"))}>
                        {getSmartAdjustScopeLabel(getSmartAdjustScope(effectiveAudioEnabled, "all"), effectiveAudioEnabled)}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onSmartVideoAdjust("video")}>
                        仅画面（镜头/时长/转场）
                    </DropdownMenuItem>
                    {/* Only show audio option when audio is enabled (use conditional rendering to avoid DOM structure issues) */}
                    {!isLoading && audioEnabled && (
                        <DropdownMenuItem onClick={() => onSmartVideoAdjust("audio")}>
                            仅音频（配音/配乐/音效）
                        </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>

            {/* Generate Audio (Fill) */}
            <Button
                onClick={() => onBatchGenerate('audio', 'fill')}
                disabled={isGenerating || isBatchOperating || (isBatchMode && selectedPanelIds.size === 0)}
                variant="outline"
                size="sm"
                className="gap-1.5 h-8"
                title={isBatchMode ? "批量生成音频 (跳过已有)" : "为所有分镜生成音频 (跳过已有)"}
            >
                {isBatchOperating && batchProgress.type === "音频" ? (
                    <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        生成音频 {batchProgress.current}/{batchProgress.total}
                    </>
                ) : (
                    <>
                        <Music className="h-3.5 w-3.5" />
                        生成音频
                    </>
                )}
            </Button>

            {/* Generate Video (Fill) */}
            <Button
                onClick={() => onBatchGenerate('video', 'fill')}
                disabled={isGenerating || isBatchOperating || (isBatchMode && selectedPanelIds.size === 0)}
                variant="outline"
                size="sm"
                className="gap-1.5 h-8"
                title={isBatchMode ? "批量生成视频 (跳过已有)" : "为所有分镜生成视频 (跳过已有)"}
            >
                {isBatchOperating && batchProgress.type === "视频" ? (
                    <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        生成视频 {batchProgress.current}/{batchProgress.total}
                    </>
                ) : (
                    <>
                        <Video className="h-3.5 w-3.5" />
                        生成视频
                    </>
                )}
            </Button>

            {/* Batch mode force regenerate buttons */}
            {isBatchMode && selectedPanelIds.size > 0 && (
                <>
                    <Button
                        onClick={() => onBatchGenerate('image', 'force')}
                        disabled={isGenerating}
                        variant="outline"
                        size="sm"
                        className="gap-1.5 h-8"
                        title={`重新生成 ${selectedPanelIds.size} 个分镜图片`}
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                        重绘 ({selectedPanelIds.size})
                    </Button>

                    <Button
                        onClick={() => onBatchGenerate('audio', 'force')}
                        disabled={isGenerating || isBatchOperating}
                        variant="outline"
                        size="sm"
                        className="gap-1.5 h-8"
                        title={`重新生成 ${selectedPanelIds.size} 个分镜音频`}
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                        重配音 ({selectedPanelIds.size})
                    </Button>

                    <Button
                        onClick={() => onBatchGenerate('video', 'force')}
                        disabled={isGenerating || isBatchOperating}
                        variant="outline"
                        size="sm"
                        className="gap-1.5 h-8"
                        title={`重新生成 ${selectedPanelIds.size} 个分镜视频`}
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                        重制作 ({selectedPanelIds.size})
                    </Button>

                    <Button
                        onClick={onBatchDelete}
                        disabled={isGenerating}
                        variant="outline"
                        size="sm"
                        className="gap-1.5 h-8 text-red-600 border-red-300 hover:bg-red-50"
                        title={`删除 ${selectedPanelIds.size} 个分镜`}
                    >
                        <TrashIcon className="h-3.5 w-3.5" />
                        删除 ({selectedPanelIds.size})
                    </Button>
                </>
            )}
        </div>
    );
}
