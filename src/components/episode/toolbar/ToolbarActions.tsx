
import { Button, Separator, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui";
import { BatchGenerateDropdown } from "./BatchGenerateDropdown";
import {
    Loader2, Wand2, Image as ImageIcon, ImagePlus,
    Video, RotateCcw, Check,
    CheckSquare, Square, Trash2 as TrashIcon,
    Volume2, Mic, Download, ChevronDown, ClipboardList,
    FileArchive, FileVideo, FileAudio, Globe
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { BatchProgress, Panel } from "@/types/episode";
import { EXPORT_FORMATS, type ExportFormat } from "@/lib/constants";
import { useButtonStates } from "@/hooks/panels";

export interface ToolbarActionsProps {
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
    handleBatchGenerate: (type: 'image' | 'audio' | 'video' | 'sfx' | 'endframe', mode: 'fill' | 'force') => void;
    onSmartVideoAdjust: (scope?: "all" | "video" | "audio") => void;
    perceptionCompressionEnabled: boolean;
    onPerceptionCompressionChange: (enabled: boolean) => void;
    onOpenPlan: () => void;
    onRetryRejected: () => void;
    onDeleteSelected: () => void;
    onExport: (format: ExportFormat) => Promise<void>;

}

export function ToolbarActions({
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
    perceptionCompressionEnabled,
    onPerceptionCompressionChange,
    onOpenPlan,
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
                    <div className="flex items-center bg-muted/30 rounded-md p-0.5 gap-0.5 border border-transparent hover:border-border/40 transition-colors">
                        {/* Image */}
                        <BatchGenerateDropdown
                            type="image"
                            icon={ImageIcon}
                            label="批量生成图片"
                            fillLabel="生成缺失图片"
                            disabled={buttonStates.generate.disabled}
                            reason={buttonStates.generate.reason}
                            isLoading={isGenerating}
                            colorClass="hover:text-emerald-600 hover:bg-emerald-50"
                            onGenerate={handleBatchGenerate}
                        />
                        {/* End Frame */}
                        <BatchGenerateDropdown
                            type="endframe"
                            icon={ImagePlus}
                            label="批量生成结束帧"
                            fillLabel="生成缺失结束帧"
                            disabled={buttonStates.batch.disabled}
                            reason={buttonStates.batch.reason}
                            isLoading={isBatchOperating && batchProgress.type === "结束帧"}
                            colorClass="hover:text-teal-600 hover:bg-teal-50"
                            onGenerate={handleBatchGenerate}
                        />
                        {/* Audio */}
                        <BatchGenerateDropdown
                            type="audio"
                            icon={Mic}
                            label="批量生成配音"
                            fillLabel="生成缺失配音"
                            disabled={buttonStates.batch.disabled}
                            reason={buttonStates.batch.reason}
                            isLoading={isBatchOperating && batchProgress.type === "配音"}
                            colorClass="hover:text-purple-600 hover:bg-purple-50"
                            onGenerate={handleBatchGenerate}
                        />
                        {/* SFX */}
                        <BatchGenerateDropdown
                            type="sfx"
                            icon={Volume2}
                            label="批量生成音效"
                            fillLabel="生成音效"
                            disabled={buttonStates.batch.disabled}
                            reason={buttonStates.batch.reason}
                            isLoading={isBatchOperating && batchProgress.type === "音效"}
                            colorClass="hover:text-amber-600 hover:bg-amber-50"
                            onGenerate={handleBatchGenerate}
                        />
                        {/* Video */}
                        <BatchGenerateDropdown
                            type="video"
                            icon={Video}
                            label="批量生成视频"
                            fillLabel="生成缺失视频"
                            disabled={buttonStates.batch.disabled}
                            reason={buttonStates.batch.reason}
                            isLoading={isBatchOperating && batchProgress.type === "视频"}
                            colorClass="hover:text-blue-600 hover:bg-blue-50"
                            onGenerate={handleBatchGenerate}
                        />
                    </div>

                    {/* AI Director */}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                disabled={buttonStates.director.disabled}
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 px-0 sm:w-auto sm:px-2.5 gap-1.5 text-muted-foreground hover:text-primary hover:bg-primary/5"
                                title={buttonStates.director.reason || "智能导演：视频与音频的统一规划"}
                            >
                                {isAnalyzingVideo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                                <span className="hidden lg:inline text-xs">智能导演</span>
                                <ChevronDown className="h-3 w-3 text-muted-foreground/70 hidden lg:inline" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="min-w-[160px]">
                            <DropdownMenuItem onClick={() => onSmartVideoAdjust("all")}>
                                全部（画面 + 音频）
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onSmartVideoAdjust("video")}>
                                仅画面（镜头/时长/转场）
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onSmartVideoAdjust("audio")}>
                                仅音频（配音/配乐/音效）
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                onClick={() => onPerceptionCompressionChange(!perceptionCompressionEnabled)}
                                className="gap-2"
                            >
                                <span className="flex h-4 w-4 items-center justify-center">
                                    {perceptionCompressionEnabled ? <Check className="h-3.5 w-3.5 text-primary" /> : null}
                                </span>
                                <div className="flex flex-col">
                                    <span>压缩感知图片</span>
                                    <span className="text-[10px] text-muted-foreground">更快，细节略降</span>
                                </div>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <Button
                        onClick={onOpenPlan}
                        disabled={buttonStates.director.disabled}
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 px-0 sm:w-auto sm:px-2.5 gap-1.5 text-muted-foreground hover:text-primary hover:bg-primary/5"
                        title={buttonStates.director.reason || "查看导演计划"}
                    >
                        <ClipboardList className="h-3.5 w-3.5" />
                        <span className="hidden lg:inline text-xs">计划</span>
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
                                title={buttonStates.export.reason || "导出剧集"}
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
