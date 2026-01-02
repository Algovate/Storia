
import { Button, Separator, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui";
import { ProjectBGMButton } from "@/components/project/bgm";
import {
    Loader2, Wand2, Image as ImageIcon,
    Video, RotateCcw,
    CheckSquare, Square, Trash2 as TrashIcon,
    Volume2, Mic, Download, Share, ChevronDown
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Project, BatchProgress } from "@/types/project";

export interface ToolbarActionsProps {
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
    batchProgress: BatchProgress;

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

    // Helper to get disabled reason
    const getDisabledReason = (action: 'generate' | 'director' | 'batch' | 'retry' | 'delete' | 'export') => {
        if (isGenerating) return "任务进行中...";
        if (isExporting) return "正在导出中...";
        if (isBatchOperating) return "批量任务进行中...";

        if (isBatchMode && selectedPanelIds.size === 0) {
            if (action === 'generate' || action === 'director' || action === 'batch' || action === 'delete') {
                return "批量模式：请先选择分镜";
            }
        }

        if (action === 'director' && isAnalyzingVideo) return "正在智能分析视频...";

        return undefined;
    };

    const isActionDisabled = (action: 'generate' | 'director' | 'batch' | 'retry' | 'delete' | 'export') => {
        return Boolean(getDisabledReason(action));
    };

    return (
        <div className="flex items-center gap-1">
            {/* Group 1: Batch Selection */}
            {panelsCount > 0 && (
                <div className="flex items-center gap-1 mr-1">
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
                        {isBatchMode ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
                        <span className="hidden sm:inline text-xs">{isBatchMode ? "退出" : "批量"}</span>
                    </Button>

                    {isBatchMode && (
                        <Button
                            onClick={onSelectAll}
                            variant="ghost"
                            size="sm"
                            className="gap-1.5 h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                        >
                            {selectedPanelIds.size === panelsCount ? "全不选" : "全选"}
                            <span className="ml-1 px-1.5 py-0.5 bg-muted rounded-full">
                                {selectedPanelIds.size}
                            </span>
                        </Button>
                    )}
                </div>
            )}

            <Separator orientation="vertical" className="h-5 mx-1 hidden sm:block" />

            {/* Group 2: Generation Tools */}
            {panelsCount > 0 && (
                <div className="flex items-center gap-1">
                    {/* Primary Action: Sequential Generate */}
                    <Button
                        onClick={() => handleBatchGenerate('image', 'fill')}
                        disabled={isGenerating || (isBatchMode && selectedPanelIds.size === 0)}
                        size="sm"
                        variant={isBatchMode ? "secondary" : "default"}
                        className={cn(
                            "gap-1.5 h-8 text-xs font-medium shadow-sm transition-all",
                            isGenerating && "opacity-80"
                        )}
                        title={getDisabledReason('generate') || (isBatchMode ? "重绘选中分镜" : "顺序生成后续分镜")}
                    >
                        {isGenerating ? (
                            <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span className="hidden sm:inline">
                                    {currentGeneratingPanelOrder ? ` #${currentGeneratingPanelOrder} ` : "处理中"}
                                </span>
                            </>
                        ) : (
                            <>
                                <ImageIcon className="h-3.5 w-3.5" />
                                <span>{isBatchMode ? "重绘选中" : "顺序生成"}</span>
                            </>
                        )}
                    </Button>

                    {/* AI Director */}
                    <Button
                        onClick={() => onSmartVideoAdjust()}
                        disabled={isActionDisabled('director')}
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 px-0 sm:w-auto sm:px-2.5 gap-1.5 text-muted-foreground hover:text-primary hover:bg-primary/5"
                        title={getDisabledReason('director') || "智能导演：自动调整视频参数"}
                    >
                        {isAnalyzingVideo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                        <span className="hidden lg:inline text-xs">智能导演</span>
                    </Button>

                    {/* Audio/Video Tools Group */}
                    {!isBatchMode && project && (
                        <>
                            <Separator orientation="vertical" className="h-4 mx-1" />
                            <ProjectBGMButton projectId={project.id} />
                        </>
                    )}

                    <div className="flex items-center bg-muted/30 rounded-md p-0.5 gap-0.5 border border-transparent hover:border-border/40 transition-colors">
                        <Button
                            onClick={() => handleBatchGenerate('audio', 'fill')}
                            disabled={isActionDisabled('batch')}
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-purple-600 hover:bg-purple-50"
                            title={getDisabledReason('batch') || "批量生成配音"}
                            aria-label="批量生成配音"
                        >
                            {isBatchOperating && batchProgress.type === "配音" ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Mic className="h-3.5 w-3.5" />
                            )}
                        </Button>
                        <Button
                            onClick={() => handleBatchGenerate('sfx', 'fill')}
                            disabled={isActionDisabled('batch')}
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-amber-600 hover:bg-amber-50"
                            title={getDisabledReason('batch') || "批量生成音效"}
                            aria-label="批量生成音效"
                        >
                            {isBatchOperating && batchProgress.type === "音效" ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Volume2 className="h-3.5 w-3.5" />
                            )}
                        </Button>
                        <Button
                            onClick={() => handleBatchGenerate('video', 'fill')}
                            disabled={isActionDisabled('batch')}
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-blue-600 hover:bg-blue-50"
                            title={getDisabledReason('batch') || "批量生成视频"}
                            aria-label="批量生成视频"
                        >
                            {isBatchOperating && batchProgress.type === "视频" ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Video className="h-3.5 w-3.5" />
                            )}
                        </Button>
                    </div>
                </div>
            )}

            {/* Group 3: Contextual & Export */}
            <Separator orientation="vertical" className="h-5 mx-1 hidden sm:block" />

            <div className="flex items-center gap-1">
                {(hasRejectedPanels || (isBatchMode && selectedPanelIds.size > 0)) ? (
                    <>
                        {hasRejectedPanels && !isBatchMode && (
                            <Button
                                onClick={onRetryRejected}
                                disabled={isActionDisabled('retry')}
                                size="sm"
                                variant="ghost"
                                className="h-8 gap-1.5 text-xs text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                                title={getDisabledReason('retry') || `重试 ${rejectedPanelsCount} 个失败分镜`}
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span className="hidden xl:inline">重试({rejectedPanelsCount})</span>
                            </Button>
                        )}

                        {isBatchMode && selectedPanelIds.size > 0 && (
                            <Button
                                onClick={onDeleteSelected}
                                disabled={isActionDisabled('delete')}
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                                title={getDisabledReason('delete') || "删除选中分镜"}
                                aria-label="删除选中分镜"
                            >
                                <TrashIcon className="h-3.5 w-3.5" />
                            </Button>
                        )}
                    </>
                ) : (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 gap-1.5 text-xs px-2.5"
                                title={getDisabledReason('export') || "导出项目"}
                            >
                                {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                                <span className="hidden sm:inline">导出</span>
                                <ChevronDown className="h-3 w-3 opacity-50" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    // Use setTimeout to allow the menu to close properly before starting the heavy operation/navigation
                                    // and to avoid any race conditions with unmounting
                                    setTimeout(() => {
                                        onExport('video-full');
                                    }, 10);
                                }}
                                disabled={isActionDisabled('export')}
                                className={cn(isExporting && "opacity-70 cursor-wait")}
                            >
                                <Video className="h-4 w-4 mr-2" />
                                <span>{isExporting ? "正在导出..." : "合成视频 (MP4)"}</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setTimeout(() => {
                                        onExport('capcut');
                                    }, 10);
                                }}
                                disabled={isActionDisabled('export')}
                            >
                                <ImageIcon className="h-4 w-4 mr-2" />
                                <span>CapCut 草稿</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
        </div>
    );
}
