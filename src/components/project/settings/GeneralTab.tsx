"use client";

import { Button } from "@/components/ui";
import { ProjectStatus } from "@prisma/client";
import { Project } from "@/types/project";
import { Series } from "@/types/project";
import { ExternalLink, Loader2, RefreshCw, ChevronDown, Layers } from "lucide-react";
import Link from "next/link";

interface GeneralTabProps {
    project: Project | null;
    seriesList: Series[];
    updateSeriesLink: (seriesId: string | null) => Promise<void>;
    syncSeries: () => Promise<void>;
    isSyncing: boolean;
    isSaving: boolean;
}

export function GeneralTab({
    project,
    seriesList,
    updateSeriesLink,
    syncSeries,
    isSyncing,
    isSaving,
}: GeneralTabProps) {
    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold">基本信息</h3>
                <p className="text-sm text-muted-foreground">项目的基础元数据与系列归属</p>
            </div>

            <div className="grid gap-6">
                <div className="p-5 rounded-xl border bg-card text-card-foreground shadow-sm">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">项目名称</span>
                            <div className="font-medium text-base">{project?.name || "-"}</div>
                        </div>
                        <div className="space-y-2">
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">当前状态</span>
                            <div>
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${project?.status === ProjectStatus.INIT ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400" :
                                    project?.status === ProjectStatus.DONE ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" :
                                        "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
                                    }`}>
                                    {project?.status}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Series Association - Promoted Section */}
                <div className="space-y-4">
                    <div className="flex items-center gap-2">
                        <Layers className="h-4 w-4 text-primary" />
                        <h4 className="font-medium">系列归属</h4>
                    </div>
                    <div className="p-5 rounded-xl border bg-card text-card-foreground shadow-sm space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium">所属系列</label>
                            <div className="relative">
                                <select
                                    value={project?.seriesId || ""}
                                    onChange={(e) => updateSeriesLink(e.target.value || null)}
                                    disabled={isSaving}
                                    className="w-full h-10 px-3 pr-8 rounded-lg border border-input bg-background/50 hover:bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none cursor-pointer"
                                >
                                    <option value="">不关联系列（独立项目）</option>
                                    {seriesList.map((series) => (
                                        <option key={series.id} value={series.id}>
                                            {series.name}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                                关联系列后，项目将自动继承系列的角色库、场景库及统一的风格设定。
                            </p>
                        </div>

                        {project?.seriesId && (
                            <div className="space-y-3 pt-2">
                                <div className="flex items-center justify-between p-3 rounded-lg bg-primary/5 border border-primary/10">
                                    <div className="flex items-center gap-3">
                                        <div className="h-8 w-8 rounded-md bg-white/80 dark:bg-black/20 flex items-center justify-center">
                                            <Layers className="h-4 w-4 text-primary" />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <p className="text-sm font-medium">已关联：{seriesList.find(s => s.id === project.seriesId)?.name}</p>
                                                <Link href={`/series/${project.seriesId}`} target="_blank">
                                                    <ExternalLink className="h-3 w-3 text-muted-foreground hover:text-primary transition-colors" />
                                                </Link>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                剧集 {project.episodeNumber ? `#${project.episodeNumber}` : "-"}
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={syncSeries}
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
            </div>
        </div>
    );
}
