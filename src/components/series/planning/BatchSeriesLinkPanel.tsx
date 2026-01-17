"use client";

import { useState, useCallback, useEffect } from "react";
import {
    Link2,
    RefreshCw,
    CheckCircle2,
    XCircle,
    Loader2,
    AlertCircle,
} from "lucide-react";
import { Button, useToast } from "@/components/ui";

interface Episode {
    id: string;
    name: string;
    episodeNumber?: number | null;
    seriesId?: string | null;
}

interface BatchSeriesLinkPanelProps {
    seriesId: string;
    onComplete?: () => void;
}

interface LinkResult {
    linked: Array<{ episodeId: string; episodeNumber: number }>;
    failed: Array<{ episodeId: string; error: string }>;
    summary: {
        total: number;
        linked: number;
        failed: number;
    };
}

export function BatchSeriesLinkPanel({ seriesId, onComplete }: BatchSeriesLinkPanelProps) {
    const toast = useToast();
    const [availableEpisodes, setAvailableEpisodes] = useState<Episode[]>([]);
    const [selectedEpisodes, setSelectedEpisodes] = useState<Set<string>>(new Set());
    const [autoAssignNumbers, setAutoAssignNumbers] = useState(true);
    const [autoSync, setAutoSync] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isLinking, setIsLinking] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [linkResult, setLinkResult] = useState<LinkResult | null>(null);

    // Fetch episodes not linked to this series
    const fetchAvailableEpisodes = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/episodes");
            if (res.ok) {
                const allEpisodes = await res.json();
                // Filter episodes that are either not linked or linked to a different series
                const available = allEpisodes.filter(
                    (ep: Episode) => !ep.seriesId || ep.seriesId !== seriesId
                );
                setAvailableEpisodes(available);
            }
        } catch (error) {
            console.error("Failed to fetch episodes:", error);
            toast.error("加载剧集失败");
        } finally {
            setIsLoading(false);
        }
    }, [seriesId, toast]);

    useEffect(() => {
        fetchAvailableEpisodes();
    }, [fetchAvailableEpisodes]);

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
        if (selectedEpisodes.size === availableEpisodes.length) {
            setSelectedEpisodes(new Set());
        } else {
            setSelectedEpisodes(new Set(availableEpisodes.map(ep => ep.id)));
        }
    }, [availableEpisodes, selectedEpisodes.size]);

    const handleBatchSync = useCallback(async (episodeIds: string[]) => {
        setIsSyncing(true);

        try {
            const res = await fetch(`/api/series/${seriesId}/episodes/batch-sync`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    episodeIds,
                }),
            });

            if (!res.ok) {
                const error = await res.json();
                throw new Error(error.message || "批量同步失败");
            }

            const result = await res.json();
            toast.success(result.message || "同步任务已启动");
        } catch (error) {
            const message = error instanceof Error ? error.message : "批量同步失败";
            toast.error(message);
        } finally {
            setIsSyncing(false);
        }
    }, [seriesId, toast]);

    const handleBatchLink = useCallback(async () => {
        if (selectedEpisodes.size === 0) return;

        setIsLinking(true);
        setLinkResult(null);

        try {
            const res = await fetch(`/api/series/${seriesId}/episodes/batch-link`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    episodeIds: Array.from(selectedEpisodes),
                    autoAssignNumbers,
                }),
            });

            if (!res.ok) {
                const error = await res.json();
                throw new Error(error.message || "批量关联失败");
            }

            const result: LinkResult = await res.json();
            setLinkResult(result);

            if (result.summary.linked > 0) {
                toast.success(`成功关联 ${result.summary.linked} 个剧集`);

                // If auto-sync is enabled, trigger batch sync
                if (autoSync && result.linked.length > 0) {
                    await handleBatchSync(result.linked.map(r => r.episodeId));
                }

                // Refresh available episodes
                await fetchAvailableEpisodes();
                setSelectedEpisodes(new Set());
                onComplete?.();
            }

            if (result.summary.failed > 0) {
                toast.error(`${result.summary.failed} 个剧集关联失败`);
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : "批量关联失败";
            toast.error(message);
        } finally {
            setIsLinking(false);
        }
    }, [seriesId, selectedEpisodes, autoAssignNumbers, autoSync, toast, fetchAvailableEpisodes, onComplete, handleBatchSync]);

    if (isLoading) {
        return (
            <div className="border rounded-xl p-6 bg-card flex items-center justify-center h-48">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (availableEpisodes.length === 0) {
        return (
            <div className="border rounded-xl p-6 bg-card">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-lg">
                            <Link2 className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-lg">批量关联与同步</h3>
                            <p className="text-xs text-muted-foreground">
                                将多个剧集批量关联到此系列
                            </p>
                        </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={fetchAvailableEpisodes}>
                        <RefreshCw className="h-4 w-4" />
                    </Button>
                </div>
                <div className="text-center py-8 text-muted-foreground">
                    <AlertCircle className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p>暂无可关联的剧集</p>
                    <p className="text-sm mt-1">所有剧集都已关联到此系列</p>
                </div>
            </div>
        );
    }

    return (
        <div className="border rounded-xl p-6 bg-card space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg">
                        <Link2 className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-lg">批量关联与同步</h3>
                        <p className="text-xs text-muted-foreground">
                            {availableEpisodes.length} 个剧集可关联
                        </p>
                    </div>
                </div>
                <Button variant="ghost" size="sm" onClick={fetchAvailableEpisodes} disabled={isLoading}>
                    <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                </Button>
            </div>

            {/* Episode Selection */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h4 className="font-medium text-sm">选择剧集</h4>
                    <Button variant="ghost" size="sm" onClick={handleSelectAll} className="h-8">
                        {selectedEpisodes.size === availableEpisodes.length ? "取消全选" : "全选"}
                    </Button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3 max-h-[300px] overflow-y-auto pr-2">
                    {availableEpisodes.map(ep => (
                        <label
                            key={ep.id}
                            className={`relative group flex flex-col p-3 rounded-xl border cursor-pointer transition-all ${selectedEpisodes.has(ep.id)
                                ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
                                : "hover:bg-muted/50 hover:border-primary/30"
                                }`}
                        >
                            <div className="flex items-start justify-between mb-2">
                                <input
                                    type="checkbox"
                                    checked={selectedEpisodes.has(ep.id)}
                                    onChange={() => handleToggleEpisode(ep.id)}
                                    className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary mt-0.5"
                                />
                                {ep.seriesId && (
                                    <span className="text-[10px] bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 rounded-full font-medium">
                                        已关联
                                    </span>
                                )}
                            </div>
                            <span className="text-sm font-medium line-clamp-2 leading-relaxed text-foreground/90">
                                {ep.name}
                            </span>
                        </label>
                    ))}
                </div>
            </div>

            {/* Options */}
            <div className="space-y-3 pt-4 border-t">
                <label className="flex items-center gap-3 cursor-pointer group">
                    <input
                        type="checkbox"
                        checked={autoAssignNumbers}
                        onChange={(e) => setAutoAssignNumbers(e.target.checked)}
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <div className="flex-1">
                        <div className="text-sm font-medium group-hover:text-primary transition-colors">
                            自动分配集数
                        </div>
                        <div className="text-xs text-muted-foreground">
                            按顺序自动分配剧集编号
                        </div>
                    </div>
                </label>

                <label className="flex items-center gap-3 cursor-pointer group">
                    <input
                        type="checkbox"
                        checked={autoSync}
                        onChange={(e) => setAutoSync(e.target.checked)}
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <div className="flex-1">
                        <div className="text-sm font-medium group-hover:text-primary transition-colors">
                            关联后自动同步
                        </div>
                        <div className="text-xs text-muted-foreground">
                            同步系列的角色、场景和风格设置
                        </div>
                    </div>
                </label>
            </div>

            {/* Result Summary */}
            {linkResult && (
                <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                    {linkResult.summary.linked > 0 && (
                        <div className="flex items-center gap-2 text-green-600">
                            <CheckCircle2 className="h-4 w-4" />
                            <span className="text-sm font-medium">
                                成功关联 {linkResult.summary.linked} 个剧集
                            </span>
                        </div>
                    )}
                    {linkResult.summary.failed > 0 && (
                        <div className="space-y-1">
                            <div className="flex items-center gap-2 text-red-600">
                                <XCircle className="h-4 w-4" />
                                <span className="text-sm font-medium">
                                    {linkResult.summary.failed} 个剧集失败
                                </span>
                            </div>
                            {linkResult.failed.map((fail, index) => (
                                <p key={index} className="text-xs text-muted-foreground ml-6">
                                    {fail.error}
                                </p>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-3">
                <Button
                    onClick={handleBatchLink}
                    disabled={selectedEpisodes.size === 0 || isLinking || isSyncing}
                    className="gap-2"
                >
                    {isLinking || isSyncing ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {isLinking ? "关联中" : "同步中"}...
                        </>
                    ) : (
                        <>
                            <Link2 className="h-4 w-4" />
                            关联剧集 ({selectedEpisodes.size})
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}
