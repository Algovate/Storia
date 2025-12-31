
import { Button, Separator } from "@/components/ui";
import { ProjectBGMButton } from "@/components/project/bgm";
import {
    Loader2, Wand2, Image as ImageIcon,
    Music, Video, RotateCcw,
    CheckSquare, Square, Trash2 as TrashIcon,
    Volume2, Mic
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Project } from "@/types/project";

interface ToolbarActionsProps {
    project: Project | null;
    panelsCount: number;

    // Status
    isGenerating: boolean;
    currentGeneratingPanelOrder: number | null;
    isAnalyzingVideo: boolean;
    isExporting: boolean;
    hasRejectedPanels: boolean;
    rejectedPanelsCount: number;

    // Batch
    isBatchMode: boolean;
    selectedPanelIds: Set<string>;
    isBatchOperating: boolean;
    batchProgress: { current: number; total: number; type: string; currentPanelOrder: number };

    // Handlers
    onToggleBatchMode: () => void;
    onSelectAll: () => void;
    handleBatchGenerate: (type: 'image' | 'audio' | 'video' | 'sfx', mode: 'fill' | 'force') => void;
    onSmartVideoAdjust: () => void;
    onRetryRejected: () => void;
    onDeleteSelected: () => void;
    onExport: (format: 'video-full' | 'capcut') => Promise<void>;
}

export function ToolbarActions({
    project,
    panelsCount,
    isGenerating,
    currentGeneratingPanelOrder,
    isAnalyzingVideo,
    isExporting,
    hasRejectedPanels,
    rejectedPanelsCount,
    isBatchMode,
    selectedPanelIds,
    isBatchOperating,
    batchProgress,
    onToggleBatchMode,
    onSelectAll,
    handleBatchGenerate,
    onSmartVideoAdjust,
    onRetryRejected,
    onDeleteSelected,
    onExport,
}: ToolbarActionsProps) {
    return (
        <div className="flex items-center gap-1">
            {/* Group 1: Batch Selection */}
            {panelsCount > 0 && (
                <div className="flex items-center gap-1 mr-2">
                    <Button
                        onClick={onToggleBatchMode}
                        variant={isBatchMode ? "secondary" : "ghost"}
                        size="sm"
                        className={cn(
                            "gap-1.5 h-8 px-2.5",
                            isBatchMode && "text-primary bg-primary/10 hover:bg-primary/20"
                        )}
                        title={isBatchMode ? "退出批量模式" : "进入批量模式"}
                    >
                        {isBatchMode ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                        <span className="hidden lg:inline">{isBatchMode ? "退出批量" : "批量选择"}</span>
                    </Button>

                    {isBatchMode && (
                        <Button
                            onClick={onSelectAll}
                            variant="ghost"
                            size="sm"
                            className="gap-1.5 h-8 px-2.5 text-muted-foreground hover:text-foreground"
                        >
                            {selectedPanelIds.size === panelsCount ? "取消全选" : "全选"}
                            <span className="ml-1 text-xs bg-muted px-1.5 py-0.5 rounded-full">
                                {selectedPanelIds.size}
                            </span>
                        </Button>
                    )}
                </div>
            )}

            <Separator orientation="vertical" className="h-6 mx-1 hidden sm:block" />

            {/* Group 2: Generation Tools */}
            {panelsCount > 0 && (
                <div className="flex items-center gap-1">
                    {/* Image Generation */}
                    <Button
                        onClick={() => handleBatchGenerate('image', 'fill')}
                        disabled={isGenerating || (isBatchMode && selectedPanelIds.size === 0)}
                        size="sm"
                        variant={isBatchMode ? "secondary" : "default"}
                        className={cn(
                            "gap-1.5 h-8 shadow-none transition-all",
                            isGenerating && "opacity-80"
                        )}
                        title="批量生成图片（仅对未生成图片的填充）"
                    >
                        {isGenerating ? (
                            <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span className="hidden sm:inline">
                                    {currentGeneratingPanelOrder ? `生成中 #${currentGeneratingPanelOrder} ` : "处理中..."}
                                </span>
                            </>
                        ) : (
                            <>
                                <ImageIcon className="h-3.5 w-3.5" />
                                <span>图片</span>
                            </>
                        )}
                    </Button>

                    {/* AI Director */}
                    <Button
                        onClick={() => onSmartVideoAdjust()}
                        disabled={isAnalyzingVideo || (isBatchMode && selectedPanelIds.size === 0)}
                        variant="ghost"
                        size="sm"
                        className="hidden sm:flex gap-1.5 h-8 px-2.5 text-muted-foreground hover:text-primary hover:bg-primary/5"
                        title="智能导演规划镜头参数（时长、运镜、转场、音效等）"
                    >
                        {isAnalyzingVideo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                        <span className="hidden lg:inline">智能导演</span>
                    </Button>

                    {/* Project BGM - shown only when not in batch mode */}
                    {!isBatchMode && project && (
                        <ProjectBGMButton projectId={project.id} />
                    )}

                    {/* Audio (Speech) */}
                    <Button
                        onClick={() => handleBatchGenerate('audio', 'fill')}
                        disabled={isGenerating || isBatchOperating || (isBatchMode && selectedPanelIds.size === 0)}
                        variant="ghost"
                        size="sm"
                        className="hidden sm:flex gap-1.5 h-8 px-2.5 text-muted-foreground hover:text-purple-600 hover:bg-purple-50"
                        title="批量生成配音（仅针对已有图片且有台词的分镜）"
                    >
                        {isBatchOperating && batchProgress.type === "配音" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                            <Mic className="h-3.5 w-3.5" />
                        )}
                        <span className="hidden xl:inline">配音</span>
                    </Button>

                    {/* SFX */}
                    <Button
                        onClick={() => handleBatchGenerate('sfx', 'fill')}
                        disabled={isGenerating || isBatchOperating || (isBatchMode && selectedPanelIds.size === 0)}
                        variant="ghost"
                        size="sm"
                        className="hidden sm:flex gap-1.5 h-8 px-2.5 text-muted-foreground hover:text-amber-600 hover:bg-amber-50"
                        title="批量生成音效（根据图片内容自动生成）"
                    >
                        {isBatchOperating && batchProgress.type === "音效" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                            <Volume2 className="h-3.5 w-3.5" />
                        )}
                        <span className="hidden xl:inline">音效</span>
                    </Button>

                    {/* Video */}
                    <Button
                        onClick={() => handleBatchGenerate('video', 'fill')}
                        disabled={isGenerating || isBatchOperating || (isBatchMode && selectedPanelIds.size === 0)}
                        variant="ghost"
                        size="sm"
                        className="hidden sm:flex gap-1.5 h-8 px-2.5 text-muted-foreground hover:text-blue-600 hover:bg-blue-50"
                        title="批量生成视频（让画面动起来）"
                    >
                        {isBatchOperating && batchProgress.type === "视频" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                            <Video className="h-3.5 w-3.5" />
                        )}
                        <span className="hidden xl:inline">视频</span>
                    </Button>
                </div>
            )}

            {/* Group 3: Contextual Actions (Retry / Force Regen / Delete) */}
            {(hasRejectedPanels || (isBatchMode && selectedPanelIds.size > 0)) && (
                <>
                    <Separator orientation="vertical" className="h-6 mx-1 hidden sm:block" />
                    <div className="flex items-center gap-1">
                        {hasRejectedPanels && !isBatchMode && (
                            <Button
                                onClick={onRetryRejected}
                                disabled={isGenerating}
                                size="sm"
                                variant="ghost"
                                className="gap-1.5 h-8 px-2.5 text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                                title={`重试 ${rejectedPanelsCount} 个失败的分镜`}
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span className="hidden xl:inline">重试失败</span>
                            </Button>
                        )}

                        {isBatchMode && selectedPanelIds.size > 0 && (
                            <>
                                <Button
                                    onClick={() => handleBatchGenerate('image', 'force')}
                                    disabled={isGenerating}
                                    variant="ghost"
                                    size="sm"
                                    className="gap-1.5 h-8 px-2.0 hover:bg-muted"
                                    title="强制重绘图片"
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                </Button>

                                <Button
                                    onClick={() => handleBatchGenerate('audio', 'force')}
                                    disabled={isGenerating || isBatchOperating}
                                    variant="ghost"
                                    size="sm"
                                    className="gap-1.5 h-8 px-2.0 hover:bg-muted"
                                    title="强制重新生成配音"
                                >
                                    <Mic className="h-3.5 w-3.5" />
                                    <RotateCcw className="h-2 w-2 -ml-1 -mb-2" />
                                </Button>

                                <Button
                                    onClick={() => handleBatchGenerate('sfx', 'force')}
                                    disabled={isGenerating || isBatchOperating}
                                    variant="ghost"
                                    size="sm"
                                    className="gap-1.5 h-8 px-2.0 hover:bg-muted"
                                    title="强制重新生成音效"
                                >
                                    <Volume2 className="h-3.5 w-3.5" />
                                    <RotateCcw className="h-2 w-2 -ml-1 -mb-2" />
                                </Button>

                                <Button
                                    onClick={() => handleBatchGenerate('video', 'force')}
                                    disabled={isGenerating || isBatchOperating}
                                    variant="ghost"
                                    size="sm"
                                    className="gap-1.5 h-8 px-2.0 hover:bg-muted"
                                    title="强制重新生成视频"
                                >
                                    <Video className="h-3.5 w-3.5" />
                                    <RotateCcw className="h-2 w-2 -ml-1 -mb-2" />
                                </Button>

                                <Button
                                    onClick={onDeleteSelected}
                                    disabled={isGenerating}
                                    variant="ghost"
                                    size="sm"
                                    className="gap-1.5 h-8 px-2.0 text-red-600 hover:text-red-700 hover:bg-red-50"
                                    title="删除选中分镜"
                                >
                                    <TrashIcon className="h-3.5 w-3.5" />
                                </Button>
                            </>
                        )}
                    </div>
                </>
            )}

            {/* Group 4: Export */}
            {panelsCount > 0 && !isBatchMode && (
                <>
                    <Separator orientation="vertical" className="h-6 mx-1 hidden sm:block" />
                    <div className="flex items-center gap-1">
                        <Button
                            onClick={() => onExport('video-full')}
                            disabled={isGenerating || isBatchOperating || isExporting}
                            variant="ghost"
                            size="sm"
                            className="gap-1.5 h-8 px-2.5 text-muted-foreground hover:text-foreground"
                            title="合成视频 (MP4)"
                        >
                            {isExporting ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Video className="h-3.5 w-3.5" />
                            )}
                            <span className="hidden xl:inline">
                                {isExporting ? "合成中..." : "合成视频"}
                            </span>
                        </Button>
                        <Button
                            onClick={() => onExport('capcut')}
                            disabled={isGenerating || isBatchOperating}
                            variant="ghost"
                            size="sm"
                            className="gap-1.5 h-8 px-2.5 text-muted-foreground hover:text-foreground"
                            title="导出 CapCut 草稿"
                        >
                            <ImageIcon className="h-3.5 w-3.5" />
                            <span className="hidden xl:inline">CapCut草稿</span>
                        </Button>
                    </div>
                </>
            )}
        </div>
    );
}
