"use client";

import { useState, useEffect, useCallback } from "react";
import {
    Download,
    Play,
    Loader2,
    CheckCircle2,
    XCircle,
    Film,
    ChevronDown,
    ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui";

interface Episode {
    id: string;
    name: string;
    fullMovieUrl?: string | null;
    episodeNumber?: number;
}

interface CollectionExportPanelProps {
    seriesId: string;
    episodes: Episode[];
}

interface ExportTask {
    taskId: string;
    status: "pending" | "processing" | "completed" | "failed";
    progress?: number;
    downloadUrl?: string;
    error?: string;
}

export function CollectionExportPanel({ seriesId, episodes }: CollectionExportPanelProps) {
    const [selectedEpisodes, setSelectedEpisodes] = useState<Set<string>>(new Set());
    const [isExpanded, setIsExpanded] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [currentTask, setCurrentTask] = useState<ExportTask | null>(null);
    const [bgmUrl, setBgmUrl] = useState("");
    const [bgmVolume, setBgmVolume] = useState(0.3);

    // Filter episodes that have videos
    const episodesWithVideo = episodes.filter(ep => ep.fullMovieUrl);

    // Poll for task status
    useEffect(() => {
        if (!currentTask || currentTask.status === "completed" || currentTask.status === "failed") {
            return;
        }

        const pollInterval = setInterval(async () => {
            try {
                const res = await fetch(
                    `/api/series/${seriesId}/export/collection?taskId=${currentTask.taskId}`
                );
                if (res.ok) {
                    const data = await res.json();
                    setCurrentTask({
                        taskId: data.taskId,
                        status: data.status,
                        progress: data.progress,
                        downloadUrl: data.downloadUrl,
                        error: data.error,
                    });

                    if (data.status === "completed" || data.status === "failed") {
                        setIsExporting(false);
                    }
                }
            } catch (error) {
                console.error("Failed to poll task status:", error);
            }
        }, 3000);

        return () => clearInterval(pollInterval);
    }, [currentTask, seriesId]);

    const handleToggleEpisode = useCallback((id: string) => {
        setSelectedEpisodes(prev => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    }, []);

    const handleSelectAll = useCallback(() => {
        if (selectedEpisodes.size === episodesWithVideo.length) {
            setSelectedEpisodes(new Set());
        } else {
            setSelectedEpisodes(new Set(episodesWithVideo.map(ep => ep.id)));
        }
    }, [episodesWithVideo, selectedEpisodes.size]);

    const handleExport = async () => {
        if (selectedEpisodes.size === 0) return;

        setIsExporting(true);
        setCurrentTask(null);

        try {
            const res = await fetch(`/api/series/${seriesId}/export/collection`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    episodeIds: Array.from(selectedEpisodes),
                    bgmUrl: bgmUrl || undefined,
                    bgmVolume,
                }),
            });

            if (res.ok) {
                const data = await res.json();
                setCurrentTask({
                    taskId: data.taskId,
                    status: "pending",
                    progress: 0,
                });
            } else {
                const error = await res.json();
                setCurrentTask({
                    taskId: "",
                    status: "failed",
                    error: error.error || "导出失败",
                });
                setIsExporting(false);
            }
        } catch (error) {
            setCurrentTask({
                taskId: "",
                status: "failed",
                error: "导出请求失败",
            });
            setIsExporting(false);
        }
    };


    // Removed early return to always show panel

    if (!isExpanded) {
        return (
            <div className="border rounded-xl p-6 bg-card">
                <div className="flex justify-between items-start">
                    <div>
                        <h3 className="font-medium text-lg mb-1">合集导出</h3>
                        <p className="text-sm text-muted-foreground">
                            将多集视频合并为一个完整视频
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">
                            {episodesWithVideo.length} 个可用视频
                        </span>
                        <Button variant="ghost" size="sm" onClick={() => setIsExpanded(true)}>
                            <ChevronDown className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="border rounded-xl p-6 bg-card space-y-6">
            {/* Header */}
            <div className="flex justify-between items-start">
                <div>
                    <h3 className="font-medium text-lg mb-1">合集导出</h3>
                    <p className="text-sm text-muted-foreground">
                        选择要合并的剧集，生成完整视频
                    </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setIsExpanded(false)}>
                    <ChevronUp className="h-4 w-4" />
                </Button>
            </div>

            {/* Episode Selection */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-blue-500/10 flex items-center justify-center text-xs font-bold text-blue-600">1</div>
                        <h4 className="font-medium">选择合成剧集</h4>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleSelectAll}
                        className="h-8"
                        disabled={episodesWithVideo.length === 0}
                    >
                        {selectedEpisodes.size === episodesWithVideo.length && episodesWithVideo.length > 0 ? "取消全选" : "全选所有"}
                    </Button>
                </div>

                {episodesWithVideo.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-center bg-muted/30 rounded-xl border border-dashed">
                        <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center mb-3">
                            <Film className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <p className="text-sm font-medium text-muted-foreground">暂无可用视频</p>
                        <p className="text-xs text-muted-foreground/70 mt-1 max-w-xs">
                            请先在通过批量生产或进入单集生成完整视频
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[200px] overflow-y-auto pr-2 custom-scrollbar">
                        {episodesWithVideo.map(ep => (
                            <label
                                key={ep.id}
                                className={`relative group flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${selectedEpisodes.has(ep.id)
                                    ? "border-blue-500 bg-blue-50 dark:bg-blue-900/10 shadow-sm"
                                    : "hover:bg-muted/50"
                                    }`}
                            >
                                <input
                                    type="checkbox"
                                    checked={selectedEpisodes.has(ep.id)}
                                    onChange={() => handleToggleEpisode(ep.id)}
                                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                                    <Film className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                </div>
                                <span className="text-sm font-medium line-clamp-1">{ep.name}</span>
                            </label>
                        ))}
                    </div>
                )}
            </div>

            {/* BGM Configuration */}
            <div className="space-y-4 pt-4 border-t">
                <div className="flex items-center gap-2 mb-2">
                    <div className="h-6 w-6 rounded-full bg-blue-500/10 flex items-center justify-center text-xs font-bold text-blue-600">2</div>
                    <h4 className="font-medium">背景音乐配置</h4>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 bg-muted/30 rounded-xl border border-dashed">
                    <div>
                        <label className="text-xs font-semibold uppercase text-muted-foreground mb-2 block">
                            背景音乐链接 (MP3/WAV)
                        </label>
                        <input
                            type="url"
                            value={bgmUrl}
                            onChange={(e) => setBgmUrl(e.target.value)}
                            placeholder="https://example.com/bgm.mp3"
                            className="w-full px-3 py-2 bg-background border rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 outline-none transition-all"
                            disabled={isExporting}
                        />
                    </div>
                    <div>
                        <label className="text-xs font-semibold uppercase text-muted-foreground mb-2 flex justify-between">
                            <span>混音音量</span>
                            <span>{Math.round(bgmVolume * 100)}%</span>
                        </label>
                        <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.1"
                            value={bgmVolume}
                            onChange={(e) => setBgmVolume(parseFloat(e.target.value))}
                            className="w-full accent-blue-600 h-2 bg-muted rounded-full appearance-none cursor-pointer"
                            disabled={isExporting}
                        />
                    </div>
                </div>
            </div>

            {/* Export Progress */}
            {currentTask && (
                <div className="bg-muted/50 rounded-lg p-4">
                    <div className="flex items-center gap-3 mb-2">
                        {currentTask.status === "pending" || currentTask.status === "processing" ? (
                            <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
                        ) : currentTask.status === "completed" ? (
                            <CheckCircle2 className="h-5 w-5 text-green-500" />
                        ) : (
                            <XCircle className="h-5 w-5 text-red-500" />
                        )}
                        <span className="font-medium">
                            {currentTask.status === "pending" && "准备导出..."}
                            {currentTask.status === "processing" && "导出中..."}
                            {currentTask.status === "completed" && "导出完成"}
                            {currentTask.status === "failed" && "导出失败"}
                        </span>
                    </div>

                    {(currentTask.status === "pending" || currentTask.status === "processing") && (
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div
                                className="h-full bg-blue-500 transition-all duration-300"
                                style={{ width: `${currentTask.progress || 0}%` }}
                            />
                        </div>
                    )}

                    {currentTask.error && (
                        <p className="text-sm text-red-500 mt-2">{currentTask.error}</p>
                    )}

                    {currentTask.status === "completed" && currentTask.downloadUrl && (
                        <a
                            href={currentTask.downloadUrl}
                            download
                            className="inline-flex items-center gap-2 mt-3 text-primary hover:underline"
                        >
                            <Download className="h-4 w-4" />
                            下载合集视频
                        </a>
                    )}
                </div>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-4 border-t">
                <Button
                    onClick={handleExport}
                    disabled={selectedEpisodes.size === 0 || isExporting}
                >
                    {isExporting ? (
                        <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            导出中...
                        </>
                    ) : (
                        <>
                            <Play className="h-4 w-4 mr-2" />
                            开始导出 ({selectedEpisodes.size} 集)
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}
