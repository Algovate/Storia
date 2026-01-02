
import { Button, Separator, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui";
import { ProjectBGMButton } from "@/components/project/bgm";
import {
    Loader2, Wand2, Image as ImageIcon,
    Video, RotateCcw,
    CheckSquare, Square, Trash2 as TrashIcon,
    Volume2, Mic, Download, ChevronDown,
    FileArchive, FileVideo, FileAudio, Globe
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Project, BatchProgress, Panel } from "@/types/project";
import { EXPORT_FORMATS, type ExportFormat } from "@/lib/constants";

export interface ToolbarActionsProps {
    project: Project | null;
    panelsCount: number;
    panels?: Panel[]; // Add panels for availability checks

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
    onExport: (format: ExportFormat) => Promise<void>;

}

export function ToolbarActions({
    project,
    panelsCount,
    panels = [],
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

    // Check format availability based on panel data
    const isFormatAvailable = (format: typeof EXPORT_FORMATS[number]) => {
        if (panels.length === 0) return false;
        
        if (format.requiresAudio) {
            return panels.some(p => p.audioUrl);
        }
        if (format.requiresVideo) {
            return panels.some(p => p.videoUrl);
        }
        if (format.requiresImages) {
            return panels.some(p => p.imageUrl);
        }
        return true;
    };

    // Get icon for export format
    const getFormatIcon = (format: typeof EXPORT_FORMATS[number]) => {
        switch (format.value) {
            case 'video-full':
                return Video;
            case 'capcut':
                return FileArchive;
            case 'webtoon':
                return Globe;
            case 'png':
                return ImageIcon;
            case 'audio-zip':
                return FileAudio;
            case 'video-zip':
                return FileVideo;
            default:
                return Download;
        }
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
                        <DropdownMenuContent align="end" className="w-56">
                            {EXPORT_FORMATS.map((format, index) => {
                                const Icon = getFormatIcon(format);
                                const isAvailable = isFormatAvailable(format);
                                
                                return (
                                    <div key={format.value}>
                                        {index === 2 && (
                                            <div className="h-px bg-border my-1 mx-2" />
                                        )}
                                        <DropdownMenuItem
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                setTimeout(() => {
                                                    onExport(format.value);
                                                }, 10);
                                            }}
                                            className="flex flex-col items-start gap-0.5 py-2.5"
                                        >
                                            <div className="flex items-center w-full">
                                                <Icon className="h-4 w-4 mr-2 flex-shrink-0" />
                                                <span className="font-medium">{format.label}</span>
                                            </div>
                                            <span className="text-xs text-muted-foreground ml-6">
                                                {!isAvailable 
                                                    ? (format.requiresAudio ? "需要音频文件" 
                                                        : format.requiresVideo ? "需要视频文件"
                                                        : format.requiresImages ? "需要图片文件"
                                                        : "不可用")
                                                    : format.description}
                                            </span>
                                        </DropdownMenuItem>
                                    </div>
                                );
                            })}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
        </div>
    );
}
