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
        <div className="grid gap-6">
            {/* Top Row: Name & Series (Primary Info) */}
            <div className="grid gap-6 md:grid-cols-[1.5fr,1fr]">
                {/* Name Editor */}
                <div className="rounded-xl border bg-card p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <label className="text-sm font-medium">剧集名称</label>
                        <span className={cn("text-[10px]", isNameNearLimit ? "text-amber-600" : "text-muted-foreground")}>
                            {nameLength}/{MAX_NAME_LENGTH}
                        </span>
                    </div>
                    <div className="relative">
                        <input
                            type="text"
                            value={editingName}
                            onChange={(e) => handleNameChange(e.target.value)}
                            onBlur={handleNameSave}
                            onKeyDown={(e) => e.key === "Enter" && handleNameSave()}
                            disabled={isUpdatingName || isSaving}
                            maxLength={MAX_NAME_LENGTH}
                            className={cn(
                                "w-full h-9 px-3 rounded-md border bg-background text-sm font-medium",
                                "focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all",
                                nameError && "border-destructive focus:border-destructive"
                            )}
                            placeholder="请输入剧集名称"
                        />
                        {isUpdatingName && (
                            <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                            </div>
                        )}
                    </div>
                    {nameError && <p className="text-[10px] text-destructive mt-1">{nameError}</p>}
                </div>

                {/* Series Connection */}
                <div className="rounded-xl border bg-card p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <label className="text-sm font-medium">所属系列</label>
                            {isSyncing && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
                        </div>
                        {episode?.seriesId && (
                            <Button variant="ghost" size="sm" onClick={() => syncSeries()} disabled={isSyncing} className="h-6 text-[10px] px-2">
                                <RefreshCw className="h-3 w-3 mr-1" /> 同步设定
                            </Button>
                        )}
                    </div>
                    <div className="relative">
                        <select
                            value={episode?.seriesId || ""}
                            onChange={(e) => updateSeriesLink(e.target.value || null)}
                            disabled={isSaving}
                            className="w-full h-9 px-3 pr-8 rounded-md border border-input bg-background text-xs focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none cursor-pointer"
                        >
                            <option value="">不关联系列（独立剧集）</option>
                            {seriesList.map((s) => (
                                <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground pointer-events-none" />
                    </div>
                    {episode?.seriesId && (
                        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                            <Layers className="h-3 w-3" />
                            已关联: <Link href={`/series/${episode.seriesId}`} target="_blank" className="hover:underline hover:text-primary transition-colors">{seriesList.find((s) => s.id === episode.seriesId)?.name}</Link>
                        </div>
                    )}
                </div>
            </div>

            {/* Status Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="rounded-lg border bg-muted/30 p-3">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">当前集数</p>
                    <p className="text-sm font-medium mt-1">{episode?.episodeNumber ? `第 ${episode.episodeNumber} 集` : "未设置"}</p>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">状态</p>
                    <div className="mt-1">{renderStatusBadge()}</div>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">更新时间</p>
                    <p className="text-sm font-medium mt-1">{formatUpdatedAt()}</p>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">ID</p>
                    <p className="text-xs font-mono text-muted-foreground mt-1 truncate" title={episode?.id}>{episode?.id?.slice(0, 8)}...</p>
                </div>
            </div>
        </div>
    );
}
