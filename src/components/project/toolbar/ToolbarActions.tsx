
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
import { useButtonStates } from "@/hooks/panels";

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

    // Use optimized button states hook
    const buttonStates = useButtonStates({
        isGenerating,
        currentGeneratingPanelOrder,
        isAnalyzingVideo,
        isExporting,
        isBatchOperating,
        batchProgress,
        isBatchMode,
        selectedPanelIds,
        panels,
        panelsCount,
        hasRejectedPanels,
    });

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
        <div className="flex items-center gap-2">
            {/* Group 1: Batch Selection */}
            {panelsCount > 0 && (
                <div className="flex items-center gap-1">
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
                    {project && (
                        <ProjectBGMButton projectId={project.id} />
                    )}

                    <div className="flex items-center bg-muted/30 rounded-md p-0.5 gap-0.5 border border-transparent hover:border-border/40 transition-colors">
                        {/* Image Dropdown */}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    disabled={buttonStates.generate.disabled}
                                    variant="ghost"
                                    size="icon"
                                    className={cn(
                                        "h-7 w-7 text-muted-foreground hover:text-emerald-600 hover:bg-emerald-50",
                                        isGenerating && "animate-pulse"
                                    )}
                                    title={buttonStates.generate.reason || "批量生成图片"}
                                    aria-label="批量生成图片"
                                >
                                    {isGenerating ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <ImageIcon className="h-3.5 w-3.5" />
                                    )}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="center" className="w-40">
                                <DropdownMenuItem onClick={() => handleBatchGenerate('image', 'fill')}>
                                    <ImageIcon className="h-4 w-4 mr-2" />
                                    生成缺失图片
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleBatchGenerate('image', 'force')}>
                                    <RotateCcw className="h-4 w-4 mr-2" />
                                    重新生成全部
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        {/* Audio Dropdown */}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    disabled={buttonStates.batch.disabled}
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-purple-600 hover:bg-purple-50"
                                    title={buttonStates.batch.reason || "批量生成配音"}
                                    aria-label="批量生成配音"
                                >
                                    {isBatchOperating && batchProgress.type === "配音" ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Mic className="h-3.5 w-3.5" />
                                    )}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="center" className="w-40">
                                <DropdownMenuItem onClick={() => handleBatchGenerate('audio', 'fill')}>
                                    <Mic className="h-4 w-4 mr-2" />
                                    生成缺失配音
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleBatchGenerate('audio', 'force')}>
                                    <RotateCcw className="h-4 w-4 mr-2" />
                                    重新生成全部
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        {/* SFX Dropdown */}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    disabled={buttonStates.batch.disabled}
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-amber-600 hover:bg-amber-50"
                                    title={buttonStates.batch.reason || "批量生成音效"}
                                    aria-label="批量生成音效"
                                >
                                    {isBatchOperating && batchProgress.type === "音效" ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Volume2 className="h-3.5 w-3.5" />
                                    )}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="center" className="w-40">
                                <DropdownMenuItem onClick={() => handleBatchGenerate('sfx', 'fill')}>
                                    <Volume2 className="h-4 w-4 mr-2" />
                                    生成音效
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleBatchGenerate('sfx', 'force')}>
                                    <RotateCcw className="h-4 w-4 mr-2" />
                                    重新生成全部
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        {/* Video Dropdown */}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    disabled={buttonStates.batch.disabled}
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-blue-600 hover:bg-blue-50"
                                    title={buttonStates.batch.reason || "批量生成视频"}
                                    aria-label="批量生成视频"
                                >
                                    {isBatchOperating && batchProgress.type === "视频" ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Video className="h-3.5 w-3.5" />
                                    )}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="center" className="w-40">
                                <DropdownMenuItem onClick={() => handleBatchGenerate('video', 'fill')}>
                                    <Video className="h-4 w-4 mr-2" />
                                    生成缺失视频
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleBatchGenerate('video', 'force')}>
                                    <RotateCcw className="h-4 w-4 mr-2" />
                                    重新生成全部
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>

                    {/* AI Director */}
                    <Button
                        onClick={() => onSmartVideoAdjust()}
                        disabled={buttonStates.director.disabled}
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 px-0 sm:w-auto sm:px-2.5 gap-1.5 text-muted-foreground hover:text-primary hover:bg-primary/5"
                        title={buttonStates.director.reason || "智能导演：自动调整视频参数"}
                    >
                        {isAnalyzingVideo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                        <span className="hidden lg:inline text-xs">智能导演</span>
                    </Button>
                </div>
            )}

            {/* Group 4: Contextual & Export */}
            <Separator orientation="vertical" className="h-5 mx-1 hidden sm:block" />

            <div className="flex items-center gap-1">
                {(hasRejectedPanels || (isBatchMode && selectedPanelIds.size > 0)) ? (
                    <>
                        {hasRejectedPanels && !isBatchMode && (
                            <Button
                                onClick={onRetryRejected}
                                disabled={buttonStates.retry.disabled}
                                size="sm"
                                variant="ghost"
                                className="h-8 gap-1.5 text-xs text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                                title={buttonStates.retry.reason || `重试 ${rejectedPanelsCount} 个失败分镜`}
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span className="hidden xl:inline">重试({rejectedPanelsCount})</span>
                            </Button>
                        )}

                        {isBatchMode && selectedPanelIds.size > 0 && (
                            <Button
                                onClick={onDeleteSelected}
                                disabled={buttonStates.delete.disabled}
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                                title={buttonStates.delete.reason || "删除选中分镜"}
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
                                disabled={buttonStates.export.disabled}
                                title={buttonStates.export.reason || "导出项目"}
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
