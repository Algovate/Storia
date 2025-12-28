"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, Badge, Button } from "@/components/ui";
import { Loader2, CheckCircle, XCircle, Clock, RefreshCw, Video, ChevronDown, ChevronUp } from "lucide-react";

interface AsyncTask {
    id: string;
    type: string;
    status: "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED";
    model: string | null;
    error: string | null;
    resultUrl: string | null;
    createdAt: string;
    panel?: {
        id: string;
        order: number;
        action: string;
    } | null;
}

interface TaskStats {
    total: number;
    pending: number;
    running: number;
    succeeded: number;
    failed: number;
}

interface TaskQueuePanelProps {
    projectId: string;
    onTaskComplete?: (task: AsyncTask) => void;
    pollInterval?: number; // in ms, default 5000
    lastUpdate?: number; // External trigger to refresh tasks
}

const statusConfig: Record<string, { icon: typeof Clock; color: string; bg: string; label: string; spinning?: boolean }> = {
    PENDING: { icon: Clock, color: "text-yellow-500", bg: "bg-yellow-500/10", label: "等待中" },
    RUNNING: { icon: Loader2, color: "text-blue-500", bg: "bg-blue-500/10", label: "处理中", spinning: true },
    SUCCEEDED: { icon: CheckCircle, color: "text-green-500", bg: "bg-green-500/10", label: "完成" },
    FAILED: { icon: XCircle, color: "text-red-500", bg: "bg-red-500/10", label: "失败" },
};

function formatTimeAgo(date: Date): string {
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    if (seconds < 60) return `${seconds}秒前`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}分钟前`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}小时前`;
    const days = Math.floor(hours / 24);
    return `${days}天前`;
}

const typeLabels: Record<string, string> = {
    VIDEO_GENERATION: "视频生成",
    AUDIO_GENERATION: "音频生成",
    PANEL_GENERATION: "分镜生成",
    IMAGE_GENERATION: "图片生成",
    AI_ANALYSIS: "智能分析",
};

export function TaskQueuePanel({ projectId, onTaskComplete, pollInterval = 5000, lastUpdate }: TaskQueuePanelProps) {
    const [tasks, setTasks] = useState<AsyncTask[]>([]);
    const [stats, setStats] = useState<TaskStats | null>(null);
    const [isExpanded, setIsExpanded] = useState(true);
    const [isPolling, setIsPolling] = useState(false);
    const [lastPolled, setLastPolled] = useState<Date | null>(null);

    // Fetch tasks
    const fetchTasks = useCallback(async () => {
        try {
            const res = await fetch(`/api/projects/${projectId}/tasks`);
            if (res.ok) {
                const data = await res.json();
                setTasks(data.tasks || []);
                setStats(data.stats || null);
            }
        } catch (error) {
            console.error("Failed to fetch tasks:", error);
        }
    }, [projectId]);

    // External refresh trigger
    useEffect(() => {
        if (lastUpdate) {
            fetchTasks();
        }
    }, [lastUpdate, fetchTasks]);

    // Poll for updates
    const pollTasks = useCallback(async () => {
        setIsPolling(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/tasks`, { method: "POST" });
            if (res.ok) {
                const data = await res.json();
                if (data.updated > 0) {
                    // Refetch tasks after poll updates
                    await fetchTasks();
                    // Notify about completed tasks
                    if (onTaskComplete && data.results) {
                        for (const result of data.results) {
                            if (result.status === "SUCCEEDED") {
                                const completedTask = tasks.find(t => t.id === result.taskId);
                                if (completedTask) {
                                    onTaskComplete(completedTask);
                                }
                            }
                        }
                    }
                }
            }
            setLastPolled(new Date());
        } catch (error) {
            console.error("Failed to poll tasks:", error);
        } finally {
            setIsPolling(false);
        }
    }, [projectId, fetchTasks, onTaskComplete, tasks]);

    // Initial fetch
    useEffect(() => {
        fetchTasks();
    }, [fetchTasks]);

    // Auto-poll when there are running tasks
    useEffect(() => {
        const hasRunningTasks = tasks.some(t => t.status === "PENDING" || t.status === "RUNNING");
        if (!hasRunningTasks) return;

        const interval = setInterval(pollTasks, pollInterval);
        return () => clearInterval(interval);
    }, [tasks, pollTasks, pollInterval]);

    // Don't render if no tasks
    if (tasks.length === 0) {
        return null;
    }

    const activeTasks = tasks.filter(t => t.status === "PENDING" || t.status === "RUNNING");
    const hasActiveTasks = activeTasks.length > 0;

    return (
        <Card className="border shadow-sm">
            <div
                className="p-3 flex items-center justify-between cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-center gap-2">
                    <Video className="h-4 w-4 text-primary" />
                    <span className="font-medium text-sm">任务队列</span>
                    {stats && (
                        <div className="flex items-center gap-1.5">
                            {stats.running > 0 && (
                                <Badge variant="secondary" className="bg-blue-500/10 text-blue-600 text-[10px] px-1.5">
                                    {stats.running} 处理中
                                </Badge>
                            )}
                            {stats.pending > 0 && (
                                <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 text-[10px] px-1.5">
                                    {stats.pending} 等待
                                </Badge>
                            )}
                        </div>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    {hasActiveTasks && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                                e.stopPropagation();
                                pollTasks();
                            }}
                            disabled={isPolling}
                            className="h-6 px-2"
                        >
                            <RefreshCw className={`h-3 w-3 ${isPolling ? "animate-spin" : ""}`} />
                        </Button>
                    )}
                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </div>
            </div>

            {isExpanded && (
                <CardContent className="p-0 border-t">
                    <div className="max-h-48 overflow-y-auto">
                        {tasks.slice(0, 10).map((task) => {
                            const config = statusConfig[task.status];
                            const StatusIcon = config.icon;
                            return (
                                <div
                                    key={task.id}
                                    className="px-3 py-2 border-b last:border-b-0 flex items-center gap-3 hover:bg-muted/20"
                                >
                                    <div className={`p-1.5 rounded ${config.bg}`}>
                                        <StatusIcon className={`h-3 w-3 ${config.color} ${config.spinning ? "animate-spin" : ""}`} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-medium">
                                                {task.panel ? `#${task.panel.order + 1}` : ""}
                                            </span>
                                            {task.panel?.action && (
                                                <span className="text-xs text-muted-foreground truncate max-w-[120px]" title={task.panel.action}>
                                                    - {task.panel.action}
                                                </span>
                                            )}
                                            <span className="text-xs text-muted-foreground truncate">
                                                {typeLabels[task.type] || task.type}
                                            </span>
                                            {task.model && (
                                                <Badge variant="outline" className="text-[10px] h-4 px-1 py-0 gap-1 font-normal border-muted-foreground/30 text-muted-foreground">
                                                    {task.model.includes('volcengine') ? 'AI' : 'Local'}
                                                    <span className="opacity-50">|</span>
                                                    {task.model.replace('volcengine-', '')}
                                                </Badge>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <span className="text-[10px] text-muted-foreground/70 font-mono">
                                                ID: {task.id.slice(-6)}
                                            </span>
                                        </div>
                                        {task.error && (
                                            <p className="text-[10px] text-red-500 truncate mt-0.5">{task.error}</p>
                                        )}
                                    </div>
                                    <div className="text-[10px] text-muted-foreground whitespace-nowrap">
                                        {formatTimeAgo(new Date(task.createdAt))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    {lastPolled && (
                        <div className="px-3 py-1.5 bg-muted/20 text-[10px] text-muted-foreground text-center">
                            上次更新: {formatTimeAgo(lastPolled)}
                        </div>
                    )}
                </CardContent>
            )}
        </Card>
    );
}
