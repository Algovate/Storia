
"use client";

import {
    Loader2, Wand2, Image as ImageIcon,
    Music, Video, RotateCcw,
    CheckSquare, Square, Trash2 as TrashIcon,
} from "lucide-react";
import { Button, Badge, Separator } from "@/components/ui";
import { ComicModeBadge } from "@/components/project";
import { ProjectBGMButton } from "@/components/project/bgm";
import type { Project, Panel } from "@/types/project";
import { cn } from "@/lib/utils";

interface TopToolbarProps {
    project: Project | null;
    panels: Panel[];
    generatedCount: number;
    panelsWithAudio: number;
    panelsWithVideo: number;

    // Status
    isGenerating: boolean;
    currentGeneratingPanelOrder: number | null;
    isBatchOperating: boolean;
    batchProgress: {
        current: number;
        total: number;
        type: string;
        currentPanelOrder: number;
    };
    isAnalyzingVideo: boolean;
    isExporting: boolean;

    // Batch Mode
    isBatchMode: boolean;
    selectedPanelIds: Set<string>;
    onToggleBatchMode: () => void;
    onSelectAll: () => void;

    // Actions
    onRetryRejected: () => void;
    handleBatchGenerate: (type: 'image' | 'audio' | 'video', mode: 'fill' | 'force') => void;
    onSmartVideoAdjust: () => void;
    onDeleteSelected: () => void;
    onExport: (format: 'video-full' | 'capcut') => Promise<void>;
}

export function TopToolbar({
    project,
    panels,
    generatedCount,
    panelsWithAudio,
    panelsWithVideo,
    isGenerating,
    currentGeneratingPanelOrder,
    isBatchOperating,
    batchProgress,
    isAnalyzingVideo,
    isExporting,
    isBatchMode,
    selectedPanelIds,
    onToggleBatchMode,
    onSelectAll,
    onRetryRejected,
    handleBatchGenerate,
    onSmartVideoAdjust,
    onDeleteSelected,
    onExport,
}: TopToolbarProps) {
    const styleLabelMap: Record<string, string> = {
        "Japanese Manga, Clean Lines": "日式黑白",
        "Cinematic, Dramatic Lighting": "电影质感",
        "Watercolor, Soft Colors": "水彩风格",
        "American Comic, Bold Colors": "美漫风格",
        "Cyberpunk, Neon Glow": "赛博朋克",
        "80s Anime, Cel Shaded": "复古动画",
    };

    const imageStyle = project?.imageStyle?.trim();
    const styleLabel = imageStyle ? (styleLabelMap[imageStyle] || "自定义风格") : null;

    const rejectedPanelsCount = panels.filter(p => p.status === "REJECTED").length;
    const hasRejectedPanels = rejectedPanelsCount > 0;

    // Helper to determine progress width
    const getProgressWidth = () => {
        if (isBatchOperating && batchProgress.total > 0) {
            return (batchProgress.current / batchProgress.total) * 100;
        }
        if (panels.length > 0) {
            return (generatedCount / panels.length) * 100;
        }
        return 0;
    };

    const progress = getProgressWidth();

    return (
        <div className="relative border-b bg-background/95 backdrop-blur-sm shrink-0 z-10 shadow-sm">
            <div className="flex items-center justify-between px-4 py-2 gap-4 h-14">

                {/* LEFT: Identity & Status */}
                <div className="flex items-center gap-4 min-w-0">
                    <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                            <ImageIcon className="h-5 w-5 text-primary" />
                        </div>
                        <div className="flex flex-col">
                            <h1 className="text-sm font-semibold leading-none">创作工坊</h1>

                        </div>
                    </div>

                    {project && (
                        <>
                            <Separator orientation="vertical" className="h-6" />
                            <ComicModeBadge mode={project.comicMode} size="sm" />
                            {styleLabel && (
                                <Badge
                                    variant="secondary"
                                    className="gap-1 h-6 font-normal bg-muted/50"
                                    title={imageStyle || undefined}
                                >
                                    {styleLabel}
                                </Badge>
                            )}
                        </>
                    )}

                    {panels.length > 0 && (
                        <div className="hidden md:flex items-center gap-2 ml-2">
                            <Badge variant="secondary" className="gap-1 h-6 font-normal bg-muted/50">
                                {generatedCount}/{panels.length} 图
                            </Badge>
                            <Badge variant="secondary" className="gap-1 h-6 font-normal bg-muted/50">
                                <Music className="h-3 w-3" />
                                {panelsWithAudio}
                            </Badge>
                            <Badge variant="secondary" className="gap-1 h-6 font-normal bg-muted/50">
                                <Video className="h-3 w-3" />
                                {panelsWithVideo}
                            </Badge>
                        </div>
                    )}
                </div>

                {/* RIGHT: Actions Toolbar */}
                <div className="flex items-center gap-1">

                    {/* Group 1: Batch Selection */}
                    {panels.length > 0 && (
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
                                    {selectedPanelIds.size === panels.length ? "取消全选" : "全选"}
                                    <span className="ml-1 text-xs bg-muted px-1.5 py-0.5 rounded-full">
                                        {selectedPanelIds.size}
                                    </span>
                                </Button>
                            )}
                        </div>
                    )}

                    <Separator orientation="vertical" className="h-6 mx-1 hidden sm:block" />

                    {/* Group 2: Generation Tools */}
                    {panels.length > 0 && (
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

                            {/* Audio */}
                            <Button
                                onClick={() => handleBatchGenerate('audio', 'fill')}
                                disabled={isGenerating || isBatchOperating || (isBatchMode && selectedPanelIds.size === 0)}
                                variant="ghost"
                                size="sm"
                                className="hidden sm:flex gap-1.5 h-8 px-2.5 text-muted-foreground hover:text-purple-600 hover:bg-purple-50"
                            >
                                {isBatchOperating && batchProgress.type === "音频" ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Music className="h-3.5 w-3.5" />
                                )}
                            </Button>

                            {/* Video */}
                            <Button
                                onClick={() => handleBatchGenerate('video', 'fill')}
                                disabled={isGenerating || isBatchOperating || (isBatchMode && selectedPanelIds.size === 0)}
                                variant="ghost"
                                size="sm"
                                className="hidden sm:flex gap-1.5 h-8 px-2.5 text-muted-foreground hover:text-blue-600 hover:bg-blue-50"
                            >
                                {isBatchOperating && batchProgress.type === "视频" ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Video className="h-3.5 w-3.5" />
                                )}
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
                                            title="强制重新生成音频"
                                        >
                                            <Music className="h-3.5 w-3.5" />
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
                    {panels.length > 0 && !isBatchMode && (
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
            </div>

            {/* Seamless Progress Line */}
            {
                (isGenerating || isBatchOperating) && (
                    <div className="absolute bottom-0 left-0 w-full h-[2px] bg-muted overflow-hidden">
                        <div
                            className="h-full bg-primary/80 transition-all duration-300 ease-out shadow-[0_0_8px_rgba(var(--primary),0.5)]"
                            style={{ width: `${progress}% ` }}
                        />
                    </div>
                )
            }
        </div >
    );
}
