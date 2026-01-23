
import { Button, Separator, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui";
import { BatchGenerateDropdown } from "./BatchGenerateDropdown";
import {
    Loader2, Wand2, Image as ImageIcon,
    Video, RotateCcw, Check,
    CheckSquare, Square, Trash2 as TrashIcon,
    Volume2, Mic, Download, ChevronDown, ClipboardList,
    FileArchive, FileVideo, FileAudio, Globe, Sparkles
} from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { BatchProgress, Panel } from "@/types/episode";
import { EXPORT_FORMATS, type ExportFormat } from "@/lib/config/constants";
import { useButtonStates } from "@/hooks/panels";
import { resolvePanelAudioUrl } from "@/lib/panels/audioUtils";
import { useAudioSettings } from "@/hooks/useAudioSettings";
import { AudioGuard } from "@/components/common/AudioGuard";
import { getSmartAdjustScope, getPlanningScopeDescription, getEffectiveAudioEnabled } from "@/lib/audio/utils";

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
    handleBatchGenerate: (type: 'image' | 'audio' | 'video' | 'sfx', mode: 'fill' | 'force') => void;
    onSmartVideoAdjust: (scope?: "all" | "video" | "audio") => void;
    perceptionCompressionEnabled: boolean;
    onPerceptionCompressionChange: (enabled: boolean) => void;
    onOpenPlan: () => void;
    onRetryRejected: () => void;
    onDeleteSelected: () => void;
    onExport: (format: ExportFormat, options?: { panelIds?: string[] }) => Promise<void>;
    onBatchEnhanceDetails: () => void;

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
    onOpenPlan,
    onRetryRejected,
    onDeleteSelected,
    onExport,
    onBatchEnhanceDetails,
}: ToolbarActionsProps) {
    const { audioEnabled, isLoading } = useAudioSettings();
    // Use effective audio enabled status to handle loading state
    const effectiveAudioEnabled = getEffectiveAudioEnabled(audioEnabled, isLoading);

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
            return panels.some(p => !!resolvePanelAudioUrl(p));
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

    const toolbarButtonClass = "h-8 rounded-full px-3 text-xs gap-1.5 text-muted-foreground hover:text-foreground hover:bg-accent/50 border border-transparent hover:border-border/70";
    const toolbarIconButtonClass = "h-8 w-8 rounded-full p-0 text-muted-foreground hover:text-foreground hover:bg-accent/50 border border-transparent hover:border-border/70";

    return (
        <div className="flex items-center gap-2">
            {/* Group 1: Batch Mode & Selection */}
            {panelsCount > 0 && (
                <div className="flex items-center gap-1">
                    <Button
                        onClick={onToggleBatchMode}
                        variant={isBatchMode ? "secondary" : "ghost"}
                        size="sm"
                        className={cn(
                            toolbarButtonClass,
                            "px-2.5",
                            isBatchMode && "text-foreground bg-accent/70 border-border/70 hover:bg-accent"
                        )}
                        title={isBatchMode ? "退出批量模式" : "进入批量模式"}
                        aria-label={isBatchMode ? "退出批量模式" : "进入批量模式"}
                    >
                        {isBatchMode ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
                    </Button>

                    {isBatchMode && (
                        <>
                            <div className="hidden sm:flex items-center text-[11px] text-muted-foreground bg-muted/40 px-2 py-1 rounded-full">
                                已选 {selectedPanelIds.size}/{panelsCount}
                            </div>
                            <Button
                                onClick={onSelectAll}
                                variant="ghost"
                                size="sm"
                                className={cn(toolbarButtonClass, "px-2.5")}
                                title={selectedPanelIds.size === panelsCount ? "全不选" : "全选"}
                                aria-label={selectedPanelIds.size === panelsCount ? "全不选" : "全选"}
                            >
                                {selectedPanelIds.size === panelsCount ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
                            </Button>
                        </>
                    )}
                </div>
            )}

            <Separator orientation="vertical" className="h-5 mx-1 hidden sm:block" />

            {/* Group 2: Generation Tools */}
            {panelsCount > 0 && (
                <div className="flex items-center gap-1">
                    <div className="flex items-center bg-muted/30 rounded-full p-0.5 gap-0.5 border border-transparent hover:border-border/40 transition-colors">
                        {/* Image */}
                        <BatchGenerateDropdown
                            type="image"
                            icon={ImageIcon}
                            label="批量生成图片"
                            fillLabel="生成缺失图片"
                            forceLabel={isBatchMode && selectedPanelIds.size > 0 ? `重新生成已选 (${selectedPanelIds.size})` : "重新生成全部"}
                            disabled={buttonStates.generate.disabled}
                            reason={buttonStates.generate.reason}
                            isLoading={isGenerating}
                            className={toolbarIconButtonClass}
                            onGenerate={handleBatchGenerate}
                        />
                        {/* Audio - Only show when audio is enabled */}
                        <AudioGuard>
                            <BatchGenerateDropdown
                                type="audio"
                                icon={Mic}
                                label="批量生成配音"
                                fillLabel="生成缺失配音"
                                forceLabel={isBatchMode && selectedPanelIds.size > 0 ? `重新生成已选 (${selectedPanelIds.size})` : "重新生成全部"}
                                disabled={buttonStates.batch.disabled}
                                reason={buttonStates.batch.reason}
                                isLoading={isBatchOperating && batchProgress.type === "配音"}
                                className={toolbarIconButtonClass}
                                onGenerate={handleBatchGenerate}
                            />
                        </AudioGuard>
                        {/* SFX - Only show when audio is enabled */}
                        <AudioGuard>
                            <BatchGenerateDropdown
                                type="sfx"
                                icon={Volume2}
                                label="批量生成音效"
                                fillLabel="生成音效"
                                forceLabel={isBatchMode && selectedPanelIds.size > 0 ? `重新生成已选 (${selectedPanelIds.size})` : "重新生成全部"}
                                disabled={buttonStates.batch.disabled}
                                reason={buttonStates.batch.reason}
                                isLoading={isBatchOperating && batchProgress.type === "音效"}
                                className={toolbarIconButtonClass}
                                onGenerate={handleBatchGenerate}
                            />
                        </AudioGuard>
                        {/* Video */}
                        <BatchGenerateDropdown
                            type="video"
                            icon={Video}
                            label="批量生成视频"
                            fillLabel="生成缺失视频"
                            forceLabel={isBatchMode && selectedPanelIds.size > 0 ? `重新生成已选 (${selectedPanelIds.size})` : "重新生成全部"}
                            disabled={buttonStates.batch.disabled}
                            reason={buttonStates.batch.reason}
                            isLoading={isBatchOperating && batchProgress.type === "视频"}
                            className={toolbarIconButtonClass}
                            onGenerate={handleBatchGenerate}
                        />
                    </div>

                    {/* Batch Detail Enhancement */}
                    <Button
                        onClick={onBatchEnhanceDetails}
                        disabled={buttonStates.batch.disabled}
                        variant="ghost"
                        size="sm"
                        className={cn(toolbarButtonClass, "w-8 px-0 sm:w-auto sm:px-2.5")}
                        title={buttonStates.batch.reason || "批量增强分镜细节描述"}
                        aria-label="细节增强"
                    >
                        <Sparkles className="h-3.5 w-3.5" />
                    </Button>

                    {/* AI Director */}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                disabled={buttonStates.director.disabled}
                                variant="ghost"
                                size="sm"
                                className={cn(toolbarButtonClass, "w-8 px-0 sm:w-auto sm:px-2.5")}
                                title={buttonStates.director.reason || "智能导演：视频与音频的统一规划"}
                                aria-label="智能导演"
                            >
                                {isAnalyzingVideo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                                <ChevronDown className="h-3 w-3 text-muted-foreground/70 hidden lg:inline" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="min-w-[170px]">
                            {/* Group 1: Planning (Settings only) */}
                            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground/70 flex items-center gap-1.5">
                                <ClipboardList className="h-3 w-3" />
                                导演策划 (仅设定)
                            </div>
                            <DropdownMenuItem onClick={() => onSmartVideoAdjust("video")}>
                                <div className="flex flex-col gap-0.5">
                                    <span>策划画面</span>
                                    <span className="text-[10px] text-muted-foreground">镜头 / 时长 / 转场</span>
                                </div>
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                                onClick={() => onSmartVideoAdjust(getSmartAdjustScope(effectiveAudioEnabled, "all"))}
                            >
                                <div className="flex flex-col gap-0.5">
                                    <span>策划全片</span>
                                    <span className="text-[10px] text-muted-foreground">
                                        {getPlanningScopeDescription(getSmartAdjustScope(effectiveAudioEnabled, "all"), effectiveAudioEnabled)}
                                    </span>
                                </div>
                            </DropdownMenuItem>

                            {/* Group 2: Production (Auto Generate) - Only show when audio is enabled */}
                            {!isLoading && audioEnabled && (
                                <>
                                    <DropdownMenuSeparator />

                                    <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground/70 flex items-center gap-1.5">
                                        <Sparkles className="h-3 w-3" />
                                        智能生成 (生产)
                                    </div>
                                    <DropdownMenuItem onClick={() => onSmartVideoAdjust("audio")}>
                                        <div className="flex flex-col gap-0.5">
                                            <span>自动配乐</span>
                                            <span className="text-[10px] text-muted-foreground">分析并生成BGM</span>
                                        </div>
                                    </DropdownMenuItem>
                                </>
                            )}


                        </DropdownMenuContent>
                    </DropdownMenu>

                    <Button
                        onClick={onOpenPlan}
                        disabled={buttonStates.director.disabled}
                        variant="ghost"
                        size="sm"
                        className={cn(toolbarButtonClass, "w-8 px-0 sm:w-auto sm:px-2.5")}
                        title={buttonStates.director.reason || "查看导演计划"}
                        aria-label="计划"
                    >
                        <ClipboardList className="h-3.5 w-3.5" />
                    </Button>
                </div>
            )}

            {/* Group 3: Contextual Actions */}
            <Separator orientation="vertical" className="h-5 mx-1 hidden sm:block" />

            <div className="flex items-center gap-1">
                {/* Retry Button - Always visible if there are rejected panels */}
                {hasRejectedPanels && (
                    <Button
                        onClick={onRetryRejected}
                        disabled={buttonStates.retry.disabled}
                        size="sm"
                        variant="ghost"
                        className={cn(toolbarButtonClass, "text-orange-600 hover:text-orange-700 hover:bg-orange-50")}
                        title={buttonStates.retry.reason || `重试 ${rejectedPanelsCount} 个失败分镜`}
                        aria-label={`重试 ${rejectedPanelsCount} 个失败分镜`}
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">重试 ({rejectedPanelsCount})</span>
                    </Button>
                )}

                {/* Batch Actions Group */}
                {isBatchMode && (
                    <>
                        <Separator orientation="vertical" className="h-5 mx-1 hidden sm:block" />
                        <Button
                            onClick={onDeleteSelected}
                            disabled={selectedPanelIds.size === 0 || isGenerating}
                            variant="ghost"
                            size="sm"
                            className={cn(
                                toolbarIconButtonClass,
                                "text-red-600 hover:text-red-700 hover:bg-red-50",
                                selectedPanelIds.size === 0 && "opacity-50 cursor-not-allowed text-muted-foreground hover:text-muted-foreground hover:bg-transparent"
                            )}
                            title="删除选中分镜"
                            aria-label="删除选中分镜"
                        >
                            <TrashIcon className="h-3.5 w-3.5" />
                        </Button>
                    </>
                )}
            </div>

            {/* Group 4: Progress & Export */}
            <Separator orientation="vertical" className="h-5 mx-1 hidden sm:block" />

            {isBatchOperating && batchProgress.total > 0 && (
                <div className="hidden sm:flex items-center text-[11px] text-primary bg-primary/10 px-2 py-1 rounded-full">
                    批量{batchProgress.type} {batchProgress.current}/{batchProgress.total}
                </div>
            )}

            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="ghost"
                        size="sm"
                        className={cn(
                            toolbarButtonClass,
                            "px-2.5",
                            isBatchMode && selectedPanelIds.size > 0 && "text-primary hover:text-primary hover:bg-primary/10"
                        )}
                        disabled={buttonStates.export.disabled}
                        title={
                            isBatchMode && selectedPanelIds.size > 0
                                ? `导出选中的 ${selectedPanelIds.size} 个分镜`
                                : (buttonStates.export.reason || "导出剧集")
                        }
                        aria-label="导出"
                    >
                        {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                        <span className="hidden sm:inline ml-1">
                            {isBatchMode && selectedPanelIds.size > 0 ? `导出选中 (${selectedPanelIds.size})` : "导出"}
                        </span>
                        <ChevronDown className="h-3 w-3 opacity-50 ml-0.5" />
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
                                            // Handle Export logic
                                            if (isBatchMode && selectedPanelIds.size > 0) {
                                                onExport(format.value, { panelIds: Array.from(selectedPanelIds) });
                                            } else {
                                                onExport(format.value);
                                            }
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
        </div>
    );
}
