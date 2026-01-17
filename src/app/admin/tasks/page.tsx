import { Button } from "@/components/ui/Button";
import { TasksTable } from "@/components/admin/TasksTable";
import { ChevronLeft, ChevronRight, RefreshCw, LayoutList, Activity } from "lucide-react";
import prisma from "@/lib/infra/db";
import type { AsyncTask } from "@/types/task";

const PAGE_SIZE = 50;

async function getTasks(page: number) {
    const skip = (page - 1) * PAGE_SIZE;

    const [tasks, total] = await Promise.all([
        prisma.asyncTask.findMany({
            orderBy: { createdAt: "desc" },
            skip,
            take: PAGE_SIZE,
        }),
        prisma.asyncTask.count(),
    ]);

    return { tasks: tasks as unknown as AsyncTask[], total };
}

export default async function AdminTasksPage({
    searchParams,
}: {
    searchParams: Promise<{ page?: string }>;
}) {
    const params = await searchParams;
    const page = Number(params.page) || 1;
    const { tasks, total } = await getTasks(page);
    const totalPages = Math.ceil(total / PAGE_SIZE);

    return (
        <div className="flex flex-col h-full space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
                        <LayoutList className="h-6 w-6 text-primary" />
                        Global Task Queue
                    </h1>
                    <p className="text-muted-foreground text-sm mt-1">
                        View and manage tasks across all episodes.
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="flex items-center bg-muted/50 px-3 py-1 rounded-full text-xs text-muted-foreground border">
                        <Activity className="h-3.5 w-3.5 mr-2 text-green-500" />
                        {total} Total Tasks
                    </div>
                    <Button variant="outline" size="sm" href={`/admin/tasks?page=${page}`}>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Refresh
                    </Button>
                </div>
            </div>

            <div className="flex flex-col gap-4">
                <div className="rounded-md border bg-card shadow-sm">
                    <TasksTable tasks={tasks} />
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between px-2">
                        <div className="text-sm text-muted-foreground">
                            Page {page} of {totalPages} • {total} total tasks
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page <= 1}
                                href={page > 1 ? `/admin/tasks?page=${page - 1}` : undefined}
                            >
                                <ChevronLeft className="h-4 w-4 mr-1" />
                                Previous
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page >= totalPages}
                                href={page < totalPages ? `/admin/tasks?page=${page + 1}` : undefined}
                            >
                                Next
                                <ChevronRight className="h-4 w-4 ml-1" />
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
