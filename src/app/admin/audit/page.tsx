import prisma from "@/lib/infra/db";
import { redirect } from "next/navigation";
import { AuditLogTable } from "@/components/admin/AuditLogTable";
import { AuditFilters } from "@/components/admin/AuditFilters";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Activity, LayoutDashboard, ListFilter, Server, Zap } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/utils";

export const dynamic = "force-dynamic";

export default async function DirectorAuditPage(props: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    // Verify admin role
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
        redirect("/");
    }

    const params = await props.searchParams;
    const typeFilter = typeof params.type === "string" ? params.type : undefined;
    const rangeParam = typeof params.range === "string" ? params.range : "7d";
    const limit = typeof params.limit === "string" ? parseInt(params.limit) : 50;

    const rangeMap: Record<string, number> = {
        "1d": 1,
        "7d": 7,
        "30d": 30,
    };
    // When range is "all", don't apply any date filter
    const rangeDays = rangeParam === "all" ? undefined : rangeMap[rangeParam];
    const rangeCutoff = rangeDays ? new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000) : undefined;

    const logs = await prisma.directorAuditLog.findMany({
        where: {
            ...(typeFilter ? { type: typeFilter } : {}),
            ...(rangeCutoff ? { createdAt: { gte: rangeCutoff } } : {}),
        },
        orderBy: {
            createdAt: "desc",
        },
        take: limit,
        include: {
            episode: {
                select: { name: true },
            },
        },
    });

    const formattedLogs = logs.map((log: typeof logs[0]) => ({
        ...log,
        input: safeJsonParse(log.input),
        output: safeJsonParse(log.output),
        metadata: safeJsonParse(log.metadata),
    }));

    const typeStats = formattedLogs.reduce<Record<string, number>>((acc, log) => {
        acc[log.type] = (acc[log.type] || 0) + 1;
        return acc;
    }, {});
    const sortedTypes = Object.entries(typeStats).sort((a, b) => b[1] - a[1]);
    const totalEvents = formattedLogs.length;
    const topType = sortedTypes[0];
    const topTypeRatio = totalEvents > 0 ? (topType?.[1] || 0) / totalEvents : 0;

    const statusStats = formattedLogs.reduce(
        (acc, log) => {
            const statusRaw = typeof log.metadata === "object" ? log.metadata?.status : safeJsonParse(log.metadata as string | null)?.status;
            const status = typeof statusRaw === "string" ? statusRaw.toUpperCase() : "UNKNOWN";
            if (status.includes("FAIL")) acc.failed += 1;
            else if (status.includes("SUCCESS")) acc.succeeded += 1;
            else acc.unknown += 1;
            return acc;
        },
        { succeeded: 0, failed: 0, unknown: 0 }
    );
    const totalStatusEvents = statusStats.succeeded + statusStats.failed + statusStats.unknown;
    const successRatio = totalStatusEvents > 0 ? statusStats.succeeded / totalStatusEvents : 0;

    const latestEvent = formattedLogs[0];
    const latestTimestamp = latestEvent?.createdAt
        ? new Date(latestEvent.createdAt).toLocaleString()
        : "暂无记录";
    const rangeLabelMap: Record<string, string> = {
        "1d": "24 小时",
        "7d": "近 7 天",
        "30d": "近 30 天",
        all: "全部",
    };
    const rangeLabel = rangeLabelMap[rangeParam] ?? "近 7 天";
    const anomalySignals = sortedTypes.filter(([, count]) => count >= 10).slice(0, 3);

    const legendItems = sortedTypes.slice(0, 5).map(([type]) => ({
        type,
        className: getTypeBadgeClass(type),
    }));

    return (
        <div className="flex flex-col h-full space-y-6">
            <section className="relative overflow-hidden rounded-3xl border bg-card/70 p-6 shadow-sm">
                <div className="pointer-events-none absolute -left-16 top-6 h-32 w-32 rounded-full bg-[radial-gradient(circle,_rgba(14,165,233,0.18),_transparent_70%)] blur-2xl" />
                <div className="pointer-events-none absolute -right-12 bottom-6 h-32 w-32 rounded-full bg-[radial-gradient(circle,_rgba(16,185,129,0.16),_transparent_70%)] blur-2xl" />

                <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-3">
                        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                            <LayoutDashboard className="h-4 w-4" />
                            生成审计
                        </div>
                        <div className="space-y-2">
                            <h1 className="text-3xl font-semibold tracking-tight font-serif">生成链路监控台</h1>
                            <p className="text-sm text-muted-foreground max-w-xl">
                                按最新生成事件聚合 AI 产出与性能趋势，快速定位异常波动。
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/80 px-3 py-1">
                                <Activity className="h-3.5 w-3.5 text-emerald-500" />
                                最近 {formattedLogs.length} 条事件
                            </div>
                            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/80 px-3 py-1">
                                <Zap className="h-3.5 w-3.5 text-sky-500" />
                                最新记录：{latestTimestamp}
                            </div>
                            {typeFilter && (
                                <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/80 px-3 py-1">
                                    <ListFilter className="h-3.5 w-3.5 text-amber-500" />
                                    已筛选类型：{typeFilter}
                                </div>
                            )}
                            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/80 px-3 py-1">
                                <ListFilter className="h-3.5 w-3.5 text-slate-500" />
                                时间范围：{rangeLabel}
                            </div>
                        </div>
                    </div>

                    <div className="grid w-full gap-4 sm:grid-cols-2 xl:max-w-xl">
                        <Card className="border bg-background/80 shadow-none">
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-muted-foreground">载入事件</p>
                                        <p className="text-2xl font-semibold mt-2 font-serif">{formattedLogs.length}</p>
                                    </div>
                                    <div className="h-10 w-10 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                                        <Activity className="h-5 w-5" />
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">默认显示 {limit} 条内的最新日志</p>
                            </CardContent>
                        </Card>
                        <Card className="border bg-background/80 shadow-none">
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-muted-foreground">类型数量</p>
                                        <p className="text-2xl font-semibold mt-2 font-serif">{Object.keys(typeStats).length}</p>
                                    </div>
                                    <div className="h-10 w-10 rounded-2xl bg-sky-500/10 text-sky-600 flex items-center justify-center">
                                        <Server className="h-5 w-5" />
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">覆盖的生成链路类型</p>
                            </CardContent>
                        </Card>
                        <Card className="border bg-background/80 shadow-none">
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-muted-foreground">高频类型</p>
                                        <p className="text-2xl font-semibold mt-2 font-serif">{topType?.[0] ?? "-"}</p>
                                    </div>
                                    <div className="h-10 w-10 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                                        <ListFilter className="h-5 w-5" />
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">占比 {(topTypeRatio * 100).toFixed(1)}%</p>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </section>

            <section className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)]">
                <Card className="border bg-card/70 shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-lg font-semibold">审计明细</CardTitle>
                        <CardDescription>筛选与检索生成链路日志</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <AuditFilters currentType={typeFilter} currentRange={rangeParam} />
                        <div className="rounded-2xl border bg-background/80">
                            <AuditLogTable logs={formattedLogs} />
                        </div>
                    </CardContent>
                </Card>

                <div className="space-y-4">
                    <Card className="border bg-card/70 shadow-sm">
                        <CardHeader>
                            <CardTitle className="text-lg font-semibold">事件分布</CardTitle>
                            <CardDescription>按类型聚合当前载入日志</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4 text-sm">
                            {legendItems.length > 0 && (
                                <div className="flex flex-wrap gap-2 text-xs">
                                    {legendItems.map(item => (
                                        <span
                                            key={item.type}
                                            className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 ${item.className}`}
                                        >
                                            <span className="h-2 w-2 rounded-full bg-current" />
                                            {item.type}
                                        </span>
                                    ))}
                                </div>
                            )}

                            {sortedTypes.length > 0 ? (
                                sortedTypes.slice(0, 6).map(([type, count]) => {
                                    const ratio = totalEvents > 0 ? count / totalEvents : 0;
                                    return (
                                        <div key={type} className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <span className="text-muted-foreground">{type}</span>
                                                <span className="font-medium text-foreground">{count}</span>
                                            </div>
                                            <div className="h-2 rounded-full bg-muted/60">
                                                <div
                                                    className={`h-2 rounded-full ${getTypeProgressClass(type)}`}
                                                    style={{ width: `${Math.min(100, ratio * 100)}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="text-sm text-muted-foreground">暂无事件统计</div>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="border bg-card/70 shadow-sm">
                        <CardHeader>
                            <CardTitle className="text-lg font-semibold">成功/失败趋势</CardTitle>
                            <CardDescription>近范围内的执行结果占比</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4 text-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">成功占比</span>
                                <span className="font-medium text-foreground">{(successRatio * 100).toFixed(1)}%</span>
                            </div>
                            <div className="h-2 rounded-full bg-muted/60 overflow-hidden">
                                <div
                                    className="h-2 bg-emerald-500/80"
                                    style={{ width: `${Math.min(100, successRatio * 100)}%` }}
                                />
                            </div>
                            <div className="grid grid-cols-3 gap-3 text-xs">
                                <div className="rounded-xl border bg-background/80 p-3">
                                    <p className="text-muted-foreground">成功</p>
                                    <p className="text-base font-semibold mt-1 text-emerald-600">{statusStats.succeeded}</p>
                                </div>
                                <div className="rounded-xl border bg-background/80 p-3">
                                    <p className="text-muted-foreground">失败</p>
                                    <p className="text-base font-semibold mt-1 text-rose-600">{statusStats.failed}</p>
                                </div>
                                <div className="rounded-xl border bg-background/80 p-3">
                                    <p className="text-muted-foreground">其他</p>
                                    <p className="text-base font-semibold mt-1">{statusStats.unknown}</p>
                                </div>
                            </div>
                            <div className="rounded-2xl border border-dashed bg-background/70 p-4 text-xs text-muted-foreground">
                                成功率下降时，优先检查失败类型的模型配置与队列压力。
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border bg-card/70 shadow-sm">
                        <CardHeader>
                            <CardTitle className="text-lg font-semibold">异常告警</CardTitle>
                            <CardDescription>高频事件与潜在风险提示</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 text-sm text-muted-foreground">
                            {anomalySignals.length > 0 ? (
                                anomalySignals.map(([type, count]) => (
                                    <div key={type} className="rounded-2xl border border-dashed bg-background/70 p-4">
                                        类型 {type} 最近出现 {count} 次，请检查对应生成链路。
                                    </div>
                                ))
                            ) : (
                                <div className="rounded-2xl border border-dashed bg-background/70 p-4">
                                    暂无异常频次，生成链路保持稳定。
                                </div>
                            )}
                            <div className="rounded-2xl border border-dashed bg-background/70 p-4">
                                建议定期清理失败日志，保持审计表读取性能。
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </section>
        </div>
    );
}

function safeJsonParse(val: string | null) {
    if (!val) return null;
    try {
        const parsed = JSON.parse(val);
        return parsed;
    } catch {
        return val;
    }
}

function getTypeBadgeClass(type: string) {
    if (type.includes("video")) return "border-blue-500/30 text-blue-600 bg-blue-50 dark:bg-blue-950/20";
    if (type.includes("audio")) return "border-emerald-500/30 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20";
    if (type.includes("voice")) return "border-pink-500/30 text-pink-600 bg-pink-50 dark:bg-pink-950/20";
    if (type.includes("image")) return "border-amber-500/30 text-amber-600 bg-amber-50 dark:bg-amber-950/20";
    if (type.includes("story")) return "border-slate-500/30 text-slate-600 bg-slate-50 dark:bg-slate-950/20";
    return "border-muted-foreground/30 text-muted-foreground bg-muted/30";
}

function getTypeProgressClass(type: string) {
    if (type.includes("video")) return "bg-blue-500/70";
    if (type.includes("audio")) return "bg-emerald-500/70";
    if (type.includes("voice")) return "bg-pink-500/70";
    if (type.includes("image")) return "bg-amber-500/70";
    if (type.includes("story")) return "bg-slate-500/70";
    return "bg-muted-foreground/60";
}
