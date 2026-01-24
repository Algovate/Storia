import { Button } from "@/components/ui/Button";
import { TasksTable } from "@/components/admin/TasksTable";
import { redirect } from "next/navigation";
import {
    Activity,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    LayoutList,
    Loader2,
    RefreshCw,
    XCircle,
} from "lucide-react";
import prisma from "@/lib/infra/db";
import type { AsyncTask } from "@/types/task";
import { Prisma, AsyncTaskType } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth/utils";

const PAGE_SIZE = 50;
const STATUS_FILTERS: AsyncTask["status"][] = ["PENDING", "RUNNING", "SUCCEEDED", "FAILED", "CANCELLED"];

type TaskStatusCounts = Record<string, number>;

type KpiCard = {
    label: string;
    value: number;
    caption: string;
    icon: typeof Activity;
    tone: string;
    iconTone: string;
};

type TaskFilters = {
    status?: AsyncTask["status"];
    type?: string;
};

type TaskTypeOption = {
    label: string;
    value: string;
};

function buildWhereClause(filters: TaskFilters): Prisma.AsyncTaskWhereInput {
    const where: Prisma.AsyncTaskWhereInput = {};

    if (filters.status) {
        where.status = filters.status;
    }

    if (filters.type) {
        where.type = filters.type as AsyncTaskType;
    }

    return where;
}

async function getTasks(page: number, filters: TaskFilters) {
    const skip = (page - 1) * PAGE_SIZE;
    const where = buildWhereClause(filters);

    const [tasks, total, statusGroups, typeRows] = await Promise.all([
        prisma.asyncTask.findMany({
            where,
            orderBy: { createdAt: "desc" },
            skip,
            take: PAGE_SIZE,
            include: {
                panel: {
                    select: {
                        id: true,
                    },
                },
            },
        }),
        prisma.asyncTask.count({ where }),
        prisma.asyncTask.groupBy({
            by: ["status"],
            _count: { status: true },
            where,
        }),
        prisma.asyncTask.findMany({
            distinct: ["type"],
            select: { type: true },
            orderBy: { type: "asc" },
        }),
    ]);

    const statusCounts = statusGroups.reduce<TaskStatusCounts>((accumulator, group) => {
        accumulator[group.status] = group._count.status;
        return accumulator;
    }, {});

    const types = typeRows
        .map((row) => row.type)
        .filter((type): type is AsyncTaskType => type !== null)
        .map((type) => ({
            label: type.replace(/_/g, " "),
            value: type,
        }))
        .sort((a, b) => a.label.localeCompare(b.label));

    return { tasks: tasks as unknown as AsyncTask[], total, statusCounts, types };
}

export default async function AdminTasksPage({
    searchParams,
}: {
    searchParams: Promise<{ page?: string; status?: string; type?: string }>;
}) {
    // Verify admin role
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
        redirect("/");
    }

    const params = await searchParams;
    const page = Number(params.page) || 1;
    const statusFilter = STATUS_FILTERS.find((status) => status === params.status);
    const typeFilter = params.type ? decodeURIComponent(params.type) : undefined;
    const { tasks, total, statusCounts, types } = await getTasks(page, {
        status: statusFilter,
        type: typeFilter,
    });
    const totalPages = Math.ceil(total / PAGE_SIZE);

    const runningCount = statusCounts.RUNNING ?? 0;
    const pendingCount = statusCounts.PENDING ?? 0;
    const succeededCount = statusCounts.SUCCEEDED ?? 0;
    const failedCount = statusCounts.FAILED ?? 0;
    const cancelledCount = statusCounts.CANCELLED ?? 0;
    const activeCount = runningCount + pendingCount;

    const KPI_CONFIG: Array<{
        label: string;
        getValue: (counts: TaskStatusCounts) => number;
        caption: string;
        icon: typeof Activity;
        tone: string;
        iconTone: string;
    }> = [
        {
            label: "运行中",
            getValue: (counts) => counts.RUNNING ?? 0,
            caption: "实时执行",
            icon: Loader2,
            tone: "border-amber-200/70 bg-amber-50/70",
            iconTone: "text-amber-600",
        },
        {
            label: "等待中",
            getValue: (counts) => counts.PENDING ?? 0,
            caption: "排队任务",
            icon: Clock,
            tone: "border-blue-200/70 bg-blue-50/70",
            iconTone: "text-blue-600",
        },
        {
            label: "成功",
            getValue: (counts) => counts.SUCCEEDED ?? 0,
            caption: "已完成",
            icon: CheckCircle2,
            tone: "border-emerald-200/70 bg-emerald-50/70",
            iconTone: "text-emerald-600",
        },
        {
            label: "失败/取消",
            getValue: (counts) => (counts.FAILED ?? 0) + (counts.CANCELLED ?? 0),
            caption: "需要关注",
            icon: XCircle,
            tone: "border-rose-200/70 bg-rose-50/70",
            iconTone: "text-rose-600",
        },
    ];

    const kpis: KpiCard[] = KPI_CONFIG.map((config) => ({
        ...config,
        value: config.getValue(statusCounts),
    }));

    const STATUS_FILTER_OPTIONS: Array<{ label: string; value?: AsyncTask["status"] }> = [
        { label: "全部" },
        { label: "等待中", value: "PENDING" },
        { label: "运行中", value: "RUNNING" },
        { label: "成功", value: "SUCCEEDED" },
        { label: "失败", value: "FAILED" },
        { label: "已取消", value: "CANCELLED" },
    ];

    const STATUS_COUNT_MAP: Record<string, number> = {
        PENDING: pendingCount,
        RUNNING: runningCount,
        SUCCEEDED: succeededCount,
        FAILED: failedCount,
        CANCELLED: cancelledCount,
    };

    const buildFilterUrl = (status?: string, type?: string, targetPage?: number) => {
        const query = new URLSearchParams();
        const pageToUse = targetPage ?? page;
        if (pageToUse > 1) query.set("page", String(pageToUse));
        if (status) query.set("status", status);
        if (type) query.set("type", encodeURIComponent(type));
        const queryString = query.toString();
        return `/admin/tasks${queryString ? `?${queryString}` : ""}`;
    };

    const statusOptions = statusFilter
        ? STATUS_FILTER_OPTIONS
        : STATUS_FILTER_OPTIONS.map((filter) => {
              const count = filter.value ? STATUS_COUNT_MAP[filter.value] : undefined;
              return {
                  ...filter,
                  label: count !== undefined ? `${filter.label} ${count}` : filter.label,
              };
          });


    return (
        <div className="flex flex-col gap-6 pb-6">
            <section className="relative overflow-hidden rounded-3xl border bg-slate-950 text-slate-100">
                <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-400/20 blur-3xl" />
                <div className="absolute bottom-0 left-0 h-40 w-40 rounded-full bg-slate-700/40 blur-3xl" />
                <div className="relative flex flex-col gap-6 p-8 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-4">
                        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                            全局队列监控
                        </div>
                        <div className="space-y-2">
                            <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-3">
                                <LayoutList className="h-7 w-7 text-emerald-300" />
                                全局任务队列
                            </h1>
                            <p className="text-sm text-slate-300 max-w-xl">
                                汇总所有剧集的异步任务，实时跟踪执行状态、失败信号与完成节奏。
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                            <div className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1">
                                <Activity className="h-3.5 w-3.5 text-emerald-300" />
                                {total} 个任务
                            </div>
                            <div className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1">
                                <Loader2 className="h-3.5 w-3.5 text-amber-300 animate-spin" />
                                {activeCount} 活跃中
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <Button
                            variant="outline"
                            size="sm"
                            type="button"
                            className="border-white/20 text-white hover:bg-white/10"
                            href={`/admin/tasks?page=${page}`}
                        >
                            <RefreshCw className="mr-2 h-4 w-4" />
                            刷新队列
                        </Button>
                    </div>
                </div>
            </section>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {kpis.map((kpi) => {
                    const Icon = kpi.icon;
                    return (
                        <div key={kpi.label} className={`rounded-2xl border ${kpi.tone} p-4 shadow-sm`}>
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                                        {kpi.label}
                                    </div>
                                    <div className="text-2xl font-semibold text-foreground font-serif">
                                        {kpi.value}
                                    </div>
                                    <div className="text-xs text-muted-foreground">{kpi.caption}</div>
                                </div>
                                <div className={`h-10 w-10 rounded-full bg-white flex items-center justify-center ${kpi.iconTone}`}>
                                    <Icon className="h-5 w-5" />
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="rounded-2xl border bg-card/80 shadow-sm overflow-hidden">
                <div className="flex flex-col gap-4 border-b px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="text-base font-semibold">队列明细</h2>
                        <p className="text-xs text-muted-foreground">按时间倒序展示，点击可查看详情。</p>
                    </div>
                    <div className="flex flex-col gap-2 text-xs text-muted-foreground">
                        <span>当前第 {page} 页，共 {totalPages} 页</span>
                        <span className="hidden sm:inline">状态/类型筛选会同步到 URL，便于分享与复查。</span>
                    </div>
                </div>
                <div className="flex flex-col gap-4 border-b px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                        {statusOptions.map((filter) => {
                            const isActive = filter.value ? filter.value === statusFilter : !statusFilter;
                            return (
                                <Button
                                    key={filter.label}
                                    variant={isActive ? "default" : "outline"}
                                    size="sm"
                                    type="button"
                                    className={isActive ? "" : "bg-transparent"}
                                    href={buildFilterUrl(filter.value, typeFilter)}
                                >
                                    {filter.label}
                                </Button>
                            );
                        })}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] uppercase tracking-wider text-muted-foreground">类型筛选</span>
                        <div className="flex flex-wrap items-center gap-2">
                            {[{ label: "全部", value: undefined }, ...types].map((typeOption) => {
                                const isActive = typeOption.value ? typeOption.value === typeFilter : !typeFilter;
                                return (
                                    <Button
                                        key={typeOption.label}
                                        variant={isActive ? "default" : "outline"}
                                        size="sm"
                                        type="button"
                                        className={isActive ? "" : "bg-transparent"}
                                        href={buildFilterUrl(statusFilter, typeOption.value)}
                                    >
                                        {typeOption.label}
                                    </Button>
                                );
                            })}
                        </div>
                    </div>
                </div>
                <TasksTable tasks={tasks} />
            </div>

            {totalPages > 1 && (
                <div className="flex flex-col gap-3 px-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-sm text-muted-foreground">
                        第 {page} / {totalPages} 页 • 共 {total} 个任务
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            type="button"
                            disabled={page <= 1}
                            href={page > 1 ? buildFilterUrl(statusFilter, typeFilter, page - 1) : undefined}
                        >
                            <ChevronLeft className="h-4 w-4 mr-1" />
                            上一页
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            type="button"
                            disabled={page >= totalPages}
                            href={page < totalPages ? buildFilterUrl(statusFilter, typeFilter, page + 1) : undefined}
                        >
                            下一页
                            <ChevronRight className="h-4 w-4 ml-1" />
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
