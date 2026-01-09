import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { TaskItem } from "@/components/episode/task-queue/TaskItem";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import prisma from "@/lib/db";
import type { AsyncTask } from "@/types/task";

const PAGE_SIZE = 50;

async function getTasks(page: number) {
    const skip = (page - 1) * PAGE_SIZE;

    const [tasks, total] = await Promise.all([
        prisma.asyncTask.findMany({
            orderBy: { createdAt: "desc" },
            skip,
            take: PAGE_SIZE,
            // Include related data if needed for display? TaskItem mainly uses flat fields.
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
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Global Task Queue</h1>
                    <p className="text-muted-foreground mt-1">
                        View and manage tasks across all episodes.
                    </p>
                </div>
                <Button variant="outline" size="sm" href={`/admin/tasks?page=${page}`}>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Refresh
                </Button>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>All Tasks ({total})</CardTitle>
                    <CardDescription>
                        Latest tasks sorted by creation time.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-0 divide-y border rounded-md">
                        {tasks.map(task => (
                            <TaskItem
                                key={task.id}
                                task={task}
                            // We don't have an onCancel handler here yet that works globally without client interaction logic.
                            // But TaskItem might require it or use it optionally?
                            // TaskItem: onCancel?: (taskId: string) => void;
                            // If undefined, the cancel button might not show.
                            />
                        ))}
                        {tasks.length === 0 && (
                            <div className="p-8 text-center text-muted-foreground">
                                No tasks found.
                            </div>
                        )}
                    </div>

                    {/* Pagination */}
                    <div className="flex items-center justify-between mt-4">
                        <div className="text-sm text-muted-foreground">
                            Page {page} of {totalPages}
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
                </CardContent>
            </Card>
        </div>
    );
}
