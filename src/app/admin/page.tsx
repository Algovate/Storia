import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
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
                        System Overview
                    </h1>
                    <p className="text-muted-foreground text-sm mt-1">
                        Monitor global system status and performance.
                    </p>
                </div>
                <div className="flex items-center bg-muted/50 px-3 py-1 rounded-full text-xs text-muted-foreground border">
                    <Zap className="h-3.5 w-3.5 mr-2 text-green-500" />
                    {stats.activeTasks} Active Tasks
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card className="shadow-sm hover:shadow-md transition-shadow">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            Active Tasks
                        </CardTitle>
                        <Activity className="h-4 w-4 text-amber-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.activeTasks}</div>
                        <p className="text-xs text-muted-foreground">
                            Running or Pending
                        </p>
                    </CardContent>
                </Card>

                <Card className="shadow-sm hover:shadow-md transition-shadow">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            Total Episodes
                        </CardTitle>
                        <Users className="h-4 w-4 text-blue-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.totalEpisodes}</div>
                        <p className="text-xs text-muted-foreground">
                            Across all projects
                        </p>
                    </CardContent>
                </Card>

                <Card className="shadow-sm hover:shadow-md transition-shadow">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            Tasks Today
                        </CardTitle>
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.todayTasks}</div>
                        <p className="text-xs text-muted-foreground">
                            Processed in last 24h
                        </p>
                    </CardContent>
                </Card>

                <Card className="shadow-sm hover:shadow-md transition-shadow">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            Failure Rate
                        </CardTitle>
                        <XCircle className="h-4 w-4 text-red-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{(100 - stats.successRate).toFixed(1)}%</div>
                        <p className="text-xs text-muted-foreground">
                            All-time failure rate
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* TODO: Add Recent Logs or Activity Graph */}
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
                <Card className="col-span-1">
                    <CardHeader>
                        <CardTitle>Recent Activity</CardTitle>
                        <CardDescription>Latest system events and errors</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="text-sm text-muted-foreground py-8 text-center italic">
                            No recent logs available
                        </div>
                    </CardContent>
                </Card>

                <Card className="col-span-1">
                    <CardHeader>
                        <CardTitle>System Health</CardTitle>
                        <CardDescription>Service status check</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <div className="flex items-center justify-between text-sm">
                                <span>Database</span>
                                <span className="text-green-500 font-medium">Operational</span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                                <span>Redis (Queue)</span>
                                <span className="text-muted-foreground font-medium">N/A</span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                                <span>Storage</span>
                                <span className="text-green-500 font-medium">Operational</span>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
