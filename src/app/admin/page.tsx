import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Activity, Users, CheckCircle2, XCircle, LayoutDashboard, Zap } from "lucide-react";

import prisma from "@/lib/infra/db";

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
    const stats = await getStats();

    return (
        <div className="flex flex-col h-full space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
                        <LayoutDashboard className="h-6 w-6 text-primary" />
                        系统概览
                    </h1>
                    <p className="text-muted-foreground text-sm mt-1">
                        监控全局系统状态与性能表现。
                    </p>
                </div>
                <div className="flex items-center bg-muted/50 px-3 py-1 rounded-full text-xs text-muted-foreground border">
                    <Zap className="h-3.5 w-3.5 mr-2 text-green-500" />
                    {stats.activeTasks} 个活跃任务
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card className="shadow-sm hover:shadow-md transition-shadow">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            活跃任务
                        </CardTitle>
                        <Activity className="h-4 w-4 text-amber-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.activeTasks}</div>
                        <p className="text-xs text-muted-foreground">
                            运行中或排队中
                        </p>
                    </CardContent>
                </Card>

                <Card className="shadow-sm hover:shadow-md transition-shadow">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            剧集总数
                        </CardTitle>
                        <Users className="h-4 w-4 text-blue-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.totalEpisodes}</div>
                        <p className="text-xs text-muted-foreground">
                            全部项目累计
                        </p>
                    </CardContent>
                </Card>

                <Card className="shadow-sm hover:shadow-md transition-shadow">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            今日任务
                        </CardTitle>
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.todayTasks}</div>
                        <p className="text-xs text-muted-foreground">
                            过去 24 小时处理
                        </p>
                    </CardContent>
                </Card>

                <Card className="shadow-sm hover:shadow-md transition-shadow">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            失败率                        </CardTitle>
                        <XCircle className="h-4 w-4 text-red-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{(100 - stats.successRate).toFixed(1)}%</div>
                        <p className="text-xs text-muted-foreground">
                            全量失败比例                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* TODO: Add Recent Logs or Activity Graph */}
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
                <Card className="col-span-1">
                    <CardHeader>
                        <CardTitle>最新动态</CardTitle>
                        <CardDescription>最近的系统事件与错误</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="text-sm text-muted-foreground py-8 text-center italic">
                            暂无近期日志
                        </div>
                    </CardContent>
                </Card>

                <Card className="col-span-1">
                    <CardHeader>
                        <CardTitle>系统健康</CardTitle>
                        <CardDescription>服务状态检查</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <div className="flex items-center justify-between text-sm">
                                <span>数据库</span>
                                <span className="text-green-500 font-medium">运行正常</span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                                <span>Redis（队列）</span>
                                <span className="text-muted-foreground font-medium">未启用</span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                                <span>存储</span>
                                <span className="text-green-500 font-medium">运行正常</span>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
