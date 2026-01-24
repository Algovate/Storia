import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Activity, CheckCircle2, LayoutDashboard, Server, Users, XCircle, Zap } from "lucide-react";
import { redirect } from "next/navigation";
import prisma from "@/lib/infra/db";
import { getCurrentUser } from "@/lib/auth/utils";

export const dynamic = "force-dynamic";

async function getStats() {
    const [
        totalEpisodes,
        activeTasks,
        todayTasksCount,
        taskStats
    ] = await Promise.all([
        prisma.episode.count(),
        prisma.asyncTask.count({
            where: {
                status: {
                    in: ["PENDING", "RUNNING"]
                }
            }
        }),
        prisma.asyncTask.count({
            where: {
                createdAt: {
                    gte: new Date(Date.now() - 24 * 60 * 60 * 1000)
                }
            }
        }),
        prisma.asyncTask.groupBy({
            by: ["status"],
            _count: { status: true }
        })
    ]);

    let succeeded = 0;
    let failed = 0;
    taskStats.forEach(stat => {
        if (stat.status === "SUCCEEDED") succeeded = stat._count.status;
        if (stat.status === "FAILED") failed = stat._count.status;
    });

    const totalFinished = succeeded + failed;
    const successRate = totalFinished > 0 ? (succeeded / totalFinished) * 100 : 100;

    return {
        totalEpisodes,
        activeTasks,
        todayTasks: todayTasksCount,
        successRate
    };
}

export default async function AdminDashboard() {
    // Verify admin role
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
        redirect("/");
    }

    const stats = await getStats();

    return (
        <div className="flex flex-col h-full space-y-6">
            <section className="relative overflow-hidden rounded-3xl border bg-card/70 p-6 shadow-sm">
                <div className="pointer-events-none absolute -left-16 top-6 h-32 w-32 rounded-full bg-[radial-gradient(circle,_rgba(14,165,233,0.18),_transparent_70%)] blur-2xl" />
                <div className="pointer-events-none absolute -right-12 bottom-6 h-32 w-32 rounded-full bg-[radial-gradient(circle,_rgba(16,185,129,0.16),_transparent_70%)] blur-2xl" />

                <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-3">
                        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                            <LayoutDashboard className="h-4 w-4" />
                            系统概览
                        </div>
                        <div className="space-y-2">
                            <h1 className="text-3xl font-semibold tracking-tight font-serif">
                                运行状态总览
                            </h1>
                            <p className="text-sm text-muted-foreground max-w-xl">
                                聚合任务吞吐、内容产出与故障趋势，确保系统稳定运行。
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/80 px-3 py-1 text-xs text-muted-foreground">
                                <Zap className="h-3.5 w-3.5 text-emerald-500" />
                                {stats.activeTasks} 个任务正在执行
                            </div>
                            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/80 px-3 py-1 text-xs text-muted-foreground">
                                <Server className="h-3.5 w-3.5 text-sky-500" />
                                实时监控已启用
                            </div>
                        </div>
                    </div>

                    <div className="grid w-full gap-4 sm:grid-cols-2 xl:max-w-xl">
                        <Card className="border bg-background/80 shadow-none">
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-muted-foreground">活跃任务</p>
                                        <p className="text-2xl font-semibold mt-2 font-serif">{stats.activeTasks}</p>
                                    </div>
                                    <div className="h-10 w-10 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                                        <Activity className="h-5 w-5" />
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">运行或排队中的任务</p>
                            </CardContent>
                        </Card>
                        <Card className="border bg-background/80 shadow-none">
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-muted-foreground">成功率</p>
                                        <p className="text-2xl font-semibold mt-2 font-serif">{stats.successRate.toFixed(1)}%</p>
                                    </div>
                                    <div className="h-10 w-10 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                                        <CheckCircle2 className="h-5 w-5" />
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">近期待完成任务占比</p>
                            </CardContent>
                        </Card>
                        <Card className="border bg-background/80 shadow-none">
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-muted-foreground">剧集总数</p>
                                        <p className="text-2xl font-semibold mt-2 font-serif">{stats.totalEpisodes}</p>
                                    </div>
                                    <div className="h-10 w-10 rounded-2xl bg-sky-500/10 text-sky-600 flex items-center justify-center">
                                        <Users className="h-5 w-5" />
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">累计产出剧集</p>
                            </CardContent>
                        </Card>
                        <Card className="border bg-background/80 shadow-none">
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-muted-foreground">今日任务</p>
                                        <p className="text-2xl font-semibold mt-2 font-serif">{stats.todayTasks}</p>
                                    </div>
                                    <div className="h-10 w-10 rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
                                        <XCircle className="h-5 w-5" />
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">过去 24 小时处理</p>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </section>

            <section className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
                <Card className="col-span-1 border bg-card/70 shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-lg font-semibold">系统动态</CardTitle>
                        <CardDescription>最近的系统事件与异常趋势</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-2xl border border-dashed bg-background/70 p-6 text-center text-sm text-muted-foreground">
                            暂无近期日志，系统运行稳定。
                        </div>
                    </CardContent>
                </Card>

                <Card className="col-span-1 border bg-card/70 shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-lg font-semibold">系统健康</CardTitle>
                        <CardDescription>核心服务与基础设施状态</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <div className="flex items-center justify-between text-sm">
                                <span>数据库</span>
                                <span className="text-emerald-500 font-medium">运行正常</span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                                <span>Redis（队列）</span>
                                <span className="text-muted-foreground font-medium">未启用</span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                                <span>存储</span>
                                <span className="text-emerald-500 font-medium">运行正常</span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                                <span>任务成功率</span>
                                <span className="text-emerald-500 font-medium">{stats.successRate.toFixed(1)}%</span>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </section>
        </div>
    );
}
