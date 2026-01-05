"use client";

import Link from "next/link";
import { Badge, Button } from "@/components/ui";
import { AlignLeft, BookText, Link2, MapPin, RefreshCw, Sparkles, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface StoryWorkshopHeaderProps {
    projectId: string;
    projectName?: string;
    seriesId?: string | null;
    seriesName?: string | null;
    episodeNumber?: number | null;
    characterCount: number;
    sceneCount: number;
    wordCount: number;
    paragraphCount: number;
    recommendedMin: number;
    recommendedMax: number;
    hasParsed: boolean;
    isParsing: boolean;
    onSyncSeries?: () => void;
    isSyncingSeries?: boolean;
}

export function StoryWorkshopHeader({
    projectId,
    projectName,
    seriesId,
    seriesName,
    episodeNumber,
    characterCount,
    sceneCount,
    wordCount,
    paragraphCount,
    recommendedMin,
    recommendedMax,
    hasParsed,
    isParsing,
    onSyncSeries,
    isSyncingSeries,
}: StoryWorkshopHeaderProps) {
    const isSeriesProject = Boolean(seriesId);
    const wordProgress = recommendedMax > 0 ? Math.min(100, (wordCount / recommendedMax) * 100) : 0;
    const wordTone = wordCount < recommendedMin
        ? "text-amber-600"
        : wordCount <= recommendedMax
            ? "text-emerald-600"
            : "text-blue-600";

    return (
        <section className="border-b bg-gradient-to-br from-primary/8 via-background to-background animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="px-6 py-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                                <span className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                                    <BookText className="h-4 w-4" />
                                </span>
                                <span className="text-sm font-semibold tracking-tight">故事工坊</span>
                            </div>
                            <Badge variant={isSeriesProject ? "secondary" : "outline"}>
                                {isSeriesProject ? "系列项目" : "独立项目"}
                            </Badge>
                            <Badge variant={isParsing ? "warning" : hasParsed ? "success" : "warning"}>
                                {isParsing ? "解析中" : hasParsed ? "已解析" : "待解析"}
                            </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground space-y-1">
                            {projectName && (
                                <div className="flex items-center gap-2">
                                    <span className="font-medium text-foreground/80">{projectName}</span>
                                    {episodeNumber ? (
                                        <span className="text-muted-foreground">第 {episodeNumber} 集</span>
                                    ) : null}
                                </div>
                            )}
                            {isSeriesProject ? (
                                <p>
                                    与 <span className="text-foreground/80 font-medium">{seriesName || "系列"}</span> 共享设定与资产，解析后可直接同步到系列库。
                                </p>
                            ) : (
                                <p>独立创作更灵活，后续可关联系列以复用角色、场景与风格设定。</p>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {isSeriesProject ? (
                            <>
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={onSyncSeries}
                                    isLoading={isSyncingSeries}
                                >
                                    <RefreshCw className="mr-1.5 h-4 w-4" />
                                    同步系列
                                </Button>
                                {seriesId && (
                                    <Link href={`/series/${seriesId}`}>
                                        <Button size="sm" variant="outline">
                                            <Sparkles className="mr-1.5 h-4 w-4" />
                                            查看系列设定
                                        </Button>
                                    </Link>
                                )}
                            </>
                        ) : (
                            <>
                                <Link href={`/projects/${projectId}/settings`}>
                                    <Button size="sm" variant="secondary">
                                        <Link2 className="mr-1.5 h-4 w-4" />
                                        关联系列
                                    </Button>
                                </Link>
                                <Link href="/">
                                    <Button size="sm" variant="outline">
                                        新建系列
                                    </Button>
                                </Link>
                            </>
                        )}
                    </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl border border-border/60 bg-background/70 p-4 shadow-sm">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <AlignLeft className="h-3.5 w-3.5" />
                                字数进度
                            </div>
                            <span className={cn("text-xs font-semibold", wordTone)}>
                                {wordCount} 字
                            </span>
                        </div>
                        <div className="mt-3 h-1.5 w-full rounded-full bg-muted/60 overflow-hidden">
                            <div
                                className={cn(
                                    "h-full rounded-full transition-all duration-300",
                                    wordCount < recommendedMin
                                        ? "bg-amber-400"
                                        : wordCount <= recommendedMax
                                            ? "bg-emerald-500"
                                            : "bg-blue-500"
                                )}
                                style={{ width: `${wordProgress}%` }}
                            />
                        </div>
                        <p className="mt-2 text-[11px] text-muted-foreground">
                            建议 {recommendedMin}-{recommendedMax} 字
                        </p>
                    </div>

                    <div className="rounded-2xl border border-border/60 bg-background/70 p-4 shadow-sm">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <AlignLeft className="h-3.5 w-3.5" />
                                段落结构
                            </div>
                            <span className="text-xs font-semibold text-foreground/80">
                                {paragraphCount} 段
                            </span>
                        </div>
                        <p className="mt-2 text-[11px] text-muted-foreground">
                            段落越清晰，拆解越稳定
                        </p>
                    </div>

                    <div className="rounded-2xl border border-border/60 bg-background/70 p-4 shadow-sm">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Users className="h-3.5 w-3.5" />
                                角色数量
                            </div>
                            <span className="text-xs font-semibold text-foreground/80">
                                {characterCount}
                            </span>
                        </div>
                        <p className="mt-2 text-[11px] text-muted-foreground">
                            {hasParsed ? "可在左侧快速补充角色" : "解析后自动生成角色"}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-border/60 bg-background/70 p-4 shadow-sm">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <MapPin className="h-3.5 w-3.5" />
                                场景数量
                            </div>
                            <span className="text-xs font-semibold text-foreground/80">
                                {sceneCount}
                            </span>
                        </div>
                        <p className="mt-2 text-[11px] text-muted-foreground">
                            {hasParsed ? "可在右侧完善场景细节" : "解析后生成场景大纲"}
                        </p>
                    </div>
                </div>
            </div>
        </section>
    );
}
