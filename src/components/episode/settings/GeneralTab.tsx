"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui";
import { EpisodeStatus } from "@prisma/client";
import { Series } from "@/types/episode";
import type { Episode } from "@/types/episode";
import { ExternalLink, Loader2, RefreshCw, ChevronDown, Layers } from "lucide-react";
import Link from "next/link";
import { EPISODE_STATUS_CONFIG } from "@/lib/config/constants";
import { cn } from "@/lib/infra/utils";
import { useEpisodeNameUpdate } from "@/hooks/useEpisodeNameUpdate";
import { useRouter } from "next/navigation";

interface GeneralTabProps {
    episode: Episode | null;
    seriesList: Series[];
    updateSeriesLink: (seriesId: string | null) => Promise<void>;
    syncSeries: (seriesIdOverride?: string | null) => Promise<{ taskId?: string; charactersCreated?: number; charactersLinked?: number; baselinesSynced?: unknown[]; message?: string; } | null>;
    isSyncing: boolean;
    isSaving: boolean;
    linkedSeries?: Series | null;
    onEpisodeUpdate?: () => void;
}

const MAX_NAME_LENGTH = 100;

export function GeneralTab({
    episode,
    seriesList,
    updateSeriesLink,
    syncSeries,
    isSyncing,
    isSaving,
    linkedSeries,
    onEpisodeUpdate,
}: GeneralTabProps) {
    const router = useRouter();
    const [nameError, setNameError] = useState<string | null>(null);
    const [isUpdatingName, setIsUpdatingName] = useState(false);
    const [editingName, setEditingName] = useState(episode?.name || "");

    const { updateName } = useEpisodeNameUpdate({
        episodeId: episode?.id || "",
        onSuccess: async () => {
            router.refresh();
            onEpisodeUpdate?.();
        },
    });

    // Update editing name when episode changes
    useEffect(() => {
        if (episode?.name) {
            setEditingName(episode.name);
        }
    }, [episode?.name]);

    const handleNameChange = (value: string) => {
        // Real-time validation
        if (value.length > MAX_NAME_LENGTH) {
            setNameError(`剧集名称不能超过${MAX_NAME_LENGTH}个字符`);
        } else if (value.trim().length === 0 && value.length > 0) {
            setNameError("剧集名称不能只包含空格");
        } else {
            setNameError(null);
        }
        setEditingName(value);
    };

    const handleNameSave = async () => {
        const trimmedName = editingName.trim();
        
        if (!trimmedName) {
            setNameError("剧集名称不能为空");
            return;
        }
        
        if (trimmedName.length > MAX_NAME_LENGTH) {
            setNameError(`剧集名称不能超过${MAX_NAME_LENGTH}个字符`);
            return;
        }

        if (trimmedName === episode?.name) {
            return;
        }

        setIsUpdatingName(true);
        setNameError(null);

        const result = await updateName(trimmedName);
        if (!result.success) {
            setNameError(result.message || "保存失败");
        }

        setIsUpdatingName(false);
    };

    const nameLength = editingName?.length || 0;
    const isNameNearLimit = nameLength > MAX_NAME_LENGTH * 0.8;
    const formatUpdatedAt = () => {
        if (!episode?.updatedAt) return "暂无保存记录";
        try {
            return new Date(episode.updatedAt).toLocaleString("zh-CN", {
                month: "numeric",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            });
        } catch {
            return "最近保存时间";
        }
    };

    const renderStatusBadge = () => {
        if (!episode?.status) return "-";
        const statusColor =
            episode.status === EpisodeStatus.DONE
                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
                : episode.status === EpisodeStatus.INIT
                    ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
                    : "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300";
        const statusLabel = EPISODE_STATUS_CONFIG[episode.status]?.label ?? episode.status;

        return (
            <span className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-semibold ${statusColor}`}>
                {statusLabel}
            </span>
        );
    };

    const summaryCards = [
        {
            title: "关联系列",
            value: linkedSeries?.name || "独立剧集",
            hint: episode?.seriesId
                ? "与系列共享角色、场景与调性"
                : "在此切换系列以复用资源",
        },
        {
            title: "当前集数",
            value: episode?.episodeNumber ? `第 ${episode.episodeNumber} 集` : "未设置集数",
            hint: episode?.seriesId ? "与系列排期同步" : "独立剧集可自由编号",
        },
        {
            title: "剧集状态",
            value: renderStatusBadge(),
            hint: "提示剧集当前阶段",
        },
        {
            title: "最近更新",
            value: formatUpdatedAt(),
            hint: "保存操作会刷新此时间",
        },
    ];

    return (
        <div className="space-y-6">
            {/* Episode Name Editor */}
            <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm space-y-4 p-5">
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-muted-foreground">
                            剧集名称 <span className="text-destructive">*</span>
                        </label>
                        <span className={cn(
                            "text-xs",
                            isNameNearLimit ? "text-amber-600" : "text-muted-foreground"
                        )}>
                            {nameLength}/{MAX_NAME_LENGTH}
                        </span>
                    </div>
                    <div className="relative">
                        <input
                            type="text"
                            value={editingName}
                            onChange={(e) => handleNameChange(e.target.value)}
                            onBlur={handleNameSave}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleNameSave();
                                }
                            }}
                            disabled={isUpdatingName || isSaving}
                            maxLength={MAX_NAME_LENGTH}
                            className={cn(
                                "w-full h-12 px-4 rounded-lg border bg-background text-lg font-medium",
                                "focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all",
                                nameError && "border-destructive focus:border-destructive focus:ring-destructive/20"
                            )}
                            placeholder="请输入剧集名称"
                        />
                        {nameError && (
                            <p className="mt-1 text-xs text-destructive">{nameError}</p>
                        )}
                        {isUpdatingName && (
                            <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {summaryCards.map((card) => (
                    <div key={card.title} className="rounded-2xl border border-border/40 bg-card/80 p-4 text-left shadow-sm">
                        <p className="text-[10px] uppercase tracking-[0.35em] text-muted-foreground">{card.title}</p>
                        <div className="mt-2 text-lg font-semibold text-foreground">{card.value}</div>
                        <p className="mt-1 text-xs text-muted-foreground">{card.hint}</p>
                    </div>
                ))}
            </div>

            <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-primary" />
                <div>
                    <h4 className="text-lg font-semibold">系列归属</h4>
                    <p className="text-sm text-muted-foreground">选择的系列会影响角色/地点库、风格与视觉锁定。</p>
                </div>
            </div>

            <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm space-y-4 p-5">
                <div className="space-y-2">
                    <label className="text-sm font-medium">所属系列</label>
                    <div className="relative">
                        <select
                            value={episode?.seriesId || ""}
                            onChange={(e) => updateSeriesLink(e.target.value || null)}
                            disabled={isSaving}
                            className="w-full h-10 px-3 pr-8 rounded-lg border border-input bg-background/50 hover:bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none cursor-pointer"
                        >
                            <option value="">不关联系列（独立剧集）</option>
                            {seriesList.map((series) => (
                                <option key={series.id} value={series.id}>
                                    {series.name}
                                </option>
                            ))}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                        关联系列后，剧集自动继承系列的角色库、地点库与统一风格。
                    </p>
                </div>

                {episode?.seriesId && (
                    <div className="space-y-3 pt-2">
                        <div className="flex items-center justify-between p-3 rounded-lg bg-primary/5 border border-primary/10">
                            <div className="flex items-center gap-3">
                                <div className="h-8 w-8 rounded-md bg-white/80 dark:bg-black/20 flex items-center justify-center">
                                    <Layers className="h-4 w-4 text-primary" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <p className="text-sm font-medium">
                                            已关联：{seriesList.find((s) => s.id === episode.seriesId)?.name}
                                        </p>
                                        <Link href={`/series/${episode.seriesId}`} target="_blank">
                                            <ExternalLink className="h-3 w-3 text-muted-foreground hover:text-primary transition-colors" />
                                        </Link>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        剧集 {episode.episodeNumber ? `#${episode.episodeNumber}` : "-"}
                                    </p>
                                </div>
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => syncSeries()}
                                disabled={isSyncing}
                                className="h-8 gap-1.5"
                            >
                                {isSyncing ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <RefreshCw className="h-3.5 w-3.5" />
                                )}
                                同步设定
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
