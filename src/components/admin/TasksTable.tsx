"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Eye, Copy, AlertCircle, Clock, Database, ChevronRight, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/infra/utils";
import type { AsyncTask } from "@/types/task";
import { Button } from "@/components/ui/Button";

interface TasksTableProps {
    tasks: AsyncTask[];
}

export function TasksTable({ tasks }: TasksTableProps) {
    const [selectedTask, setSelectedTask] = useState<AsyncTask | null>(null);

    return (
        <>
            <div className="rounded-md border bg-card">
                <table className="w-full text-sm text-left">
                    <thead className="bg-muted/40 text-muted-foreground font-medium text-xs uppercase tracking-wider">
                        <tr>
                            <th className="h-9 px-4 align-middle w-[160px]">Created</th>
                            <th className="h-9 px-4 align-middle w-[140px]">Type</th>
                            <th className="h-9 px-4 align-middle w-[100px]">Status</th>
                            <th className="h-9 px-4 align-middle">Episode ID</th>
                            <th className="h-9 px-4 align-middle hidden xl:table-cell w-[200px]">Task ID</th>
                            <th className="h-9 px-4 align-middle w-[160px]">Updated</th>
                            <th className="h-9 px-4 align-middle text-right w-[80px]"></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                        {tasks.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="p-8 text-center text-muted-foreground">
                                    <div className="flex flex-col items-center gap-2">
                                        <Database className="h-8 w-8 opacity-20" />
                                        <p>No tasks found.</p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            tasks.map((task) => (
                                <tr
                                    key={task.id}
                                    className={cn(
                                        "hover:bg-muted/50 transition-colors cursor-pointer group",
                                        selectedTask?.id === task.id && "bg-muted/80"
                                    )}
                                    onClick={() => setSelectedTask(task)}
                                >
                                    <td className="p-2 px-4 align-middle text-muted-foreground whitespace-nowrap font-mono text-xs">
                                        {format(new Date(task.createdAt), "MM-dd HH:mm:ss")}
                                    </td>
                                    <td className="p-2 px-4 align-middle">
                                        <TaskTypeBadge type={task.type} />
                                    </td>
                                    <td className="p-2 px-4 align-middle">
                                        <TaskStatusBadge status={task.status} />
                                    </td>
                                    <td className="p-2 px-4 align-middle font-mono text-xs text-muted-foreground truncate max-w-[200px]">
                                        {task.episodeId?.slice(0, 12) || "-"}
                                    </td>
                                    <td className="p-2 px-4 align-middle font-mono text-xs text-muted-foreground/60 truncate hidden xl:table-cell">
                                        {task.id.slice(0, 24)}...
                                    </td>
                                    <td className="p-2 px-4 align-middle text-muted-foreground whitespace-nowrap font-mono text-xs">
                                        {format(new Date(task.updatedAt), "MM-dd HH:mm:ss")}
                                    </td>
                                    <td className="p-2 px-4 align-middle text-right">
                                        <ChevronRight className="h-4 w-4 text-muted-foreground/30 group-hover:text-muted-foreground transition-colors ml-auto" />
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            <Sheet open={!!selectedTask} onOpenChange={(open) => !open && setSelectedTask(null)}>
                <SheetContent className="w-full sm:max-w-xl md:max-w-2xl p-0 flex flex-col gap-0 bg-background" side="right">
                    {selectedTask && <TaskDetailsPanel task={selectedTask} onClose={() => setSelectedTask(null)} />}
                </SheetContent>
            </Sheet>
        </>
    );
}

// ---------------------------------------------------------------------------
// Sub-Components
// ---------------------------------------------------------------------------

function TaskDetailsPanel({ task, onClose }: { task: AsyncTask; onClose: () => void }) {
    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
    };

    return (
        <div className="flex flex-col h-full">
            <SheetHeader className="p-6 border-b shrink-0">
                <div className="flex items-center gap-2 mb-2">
                    <TaskStatusBadge status={task.status} />
                    <span className="text-xs text-muted-foreground font-mono">{task.id.slice(0, 12)}...</span>
                </div>
                <SheetTitle className="text-xl flex items-center gap-2">
                    <TaskTypeBadge type={task.type} />
                </SheetTitle>
                <SheetDescription className="flex items-center gap-4 text-xs mt-2">
                    <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        Created: {new Date(task.createdAt).toLocaleString()}
                    </span>
                </SheetDescription>
            </SheetHeader>

            <ScrollArea className="flex-1">
                <div className="p-6 space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="p-3 bg-muted/40 rounded border">
                            <label className="text-[10px] uppercase font-semibold text-muted-foreground mb-1 block">Episode ID</label>
                            <div className="font-mono text-xs truncate">{task.episodeId || "N/A"}</div>
                        </div>
                        <div className="p-3 bg-muted/40 rounded border">
                            <label className="text-[10px] uppercase font-semibold text-muted-foreground mb-1 block">Updated</label>
                            <div className="font-mono text-xs">{new Date(task.updatedAt).toLocaleString()}</div>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <label className="text-sm font-semibold">Task ID</label>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6"
                                    onClick={() => copyToClipboard(task.id)}
                                >
                                    <Copy className="h-3 w-3" />
                                </Button>
                            </div>
                            <pre className="bg-slate-950 text-slate-50 p-3 rounded-lg text-[11px] font-mono overflow-x-auto border shadow-inner">
                                {task.id}
                            </pre>
                        </div>

                        {task.metadata && (
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <label className="text-sm font-semibold">Metadata</label>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6"
                                        onClick={() => copyToClipboard(JSON.stringify(task.metadata, null, 2))}
                                    >
                                        <Copy className="h-3 w-3" />
                                    </Button>
                                </div>
                                <pre className="bg-slate-950 text-slate-50 p-3 rounded-lg text-[11px] font-mono overflow-x-auto whitespace-pre-wrap max-h-[300px] border shadow-inner">
                                    {typeof task.metadata === 'string' ? task.metadata : JSON.stringify(task.metadata, null, 2)}
                                </pre>
                            </div>
                        )}

                        {task.resultUrl && (
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <label className="text-sm font-semibold">Result URL</label>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6"
                                        onClick={() => copyToClipboard(task.resultUrl!)}
                                    >
                                        <Copy className="h-3 w-3" />
                                    </Button>
                                </div>
                                <a
                                    href={task.resultUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs text-primary hover:underline font-mono break-all block p-3 bg-muted/40 rounded border"
                                >
                                    {task.resultUrl}
                                </a>
                            </div>
                        )}

                        {task.error && (
                            <div>
                                <label className="text-sm font-semibold text-destructive mb-2 block">Error Message</label>
                                <pre className="bg-destructive/10 text-destructive p-3 rounded-lg text-[11px] font-mono overflow-x-auto whitespace-pre-wrap border border-destructive/20">
                                    {task.error}
                                </pre>
                            </div>
                        )}
                    </div>
                </div>
            </ScrollArea>

            <div className="p-4 border-t bg-muted/20 shrink-0 flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
            </div>
        </div>
    );
}

// ---------------------------------------------------------------------------
// Badges & Formatters
// ---------------------------------------------------------------------------

function TaskStatusBadge({ status }: { status: string }) {
    let className = "border-muted-foreground text-muted-foreground";
    let icon = null;

    if (status === "PENDING") {
        className = "border-blue-500/30 text-blue-600 bg-blue-50 dark:bg-blue-950/20";
        icon = <Clock className="h-3 w-3 mr-1" />;
    } else if (status === "RUNNING") {
        className = "border-amber-500/30 text-amber-600 bg-amber-50 dark:bg-amber-950/20";
        icon = <Loader2 className="h-3 w-3 mr-1 animate-spin" />;
    } else if (status === "SUCCEEDED") {
        className = "border-green-500/30 text-green-600 bg-green-50 dark:bg-green-950/20";
        icon = <CheckCircle2 className="h-3 w-3 mr-1" />;
    } else if (status === "FAILED") {
        className = "border-red-500/30 text-red-600 bg-red-50 dark:bg-red-950/20";
        icon = <XCircle className="h-3 w-3 mr-1" />;
    } else if (status === "CANCELLED") {
        className = "border-gray-500/30 text-gray-600 bg-gray-50 dark:bg-gray-950/20";
        icon = <XCircle className="h-3 w-3 mr-1" />;
    }

    return (
        <Badge variant="outline" className={cn("text-[10px] font-bold px-1.5 py-0 h-5 flex items-center gap-0.5", className)}>
            {icon}
            {status}
        </Badge>
    );
}

function TaskTypeBadge({ type }: { type: string }) {
    const formatted = type.toUpperCase().replace(/_/g, " ");
    let className = "border-muted-foreground text-muted-foreground";

    if (type.includes("image")) className = "border-green-500/30 text-green-600 bg-green-50 dark:bg-green-950/20";
    if (type.includes("video")) className = "border-blue-500/30 text-blue-600 bg-blue-50 dark:bg-blue-950/20";
    if (type.includes("audio") || type.includes("bgm")) className = "border-purple-500/30 text-purple-600 bg-purple-50 dark:bg-purple-950/20";
    if (type.includes("tts") || type.includes("voice")) className = "border-pink-500/30 text-pink-600 bg-pink-50 dark:bg-pink-950/20";
    if (type.includes("ai") || type.includes("analysis")) className = "border-amber-500/30 text-amber-600 bg-amber-50 dark:bg-amber-950/20";

    return (
        <Badge variant="outline" className={cn("text-[10px] font-bold px-1.5 py-0 h-5 truncate max-w-[120px]", className)}>
            {formatted}
        </Badge>
    );
}
