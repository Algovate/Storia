"use client";

import { useState } from "react";
import { Plus, Loader2, GitBranch, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui";

export interface PlotThread {
    id: string;
    name: string;
    description?: string | null;
    threadType: string;
    status: string;
    priority: number;
    notes?: string | null;
    episodes?: PlotThreadEpisode[];
}

export interface PlotThreadEpisode {
    id: string;
    projectId: string;
    touchType: string;
    significance?: string | null;
    project?: { id: string; name: string; episodeNumber?: number | null } | null;
}

interface PlotThreadPanelProps {
    threads: PlotThread[];
    onCreateThread: (data: CreateThreadData) => void;
    onUpdateThread: (id: string, data: Partial<PlotThread>) => void;
    onDeleteThread: (id: string) => void;
    isCreating: boolean;
    isUpdating: string | null;
    isDeleting: string | null;
}

export interface CreateThreadData {
    name: string;
    description?: string;
    threadType: string;
    priority: number;
}

const THREAD_TYPES = [
    { value: "main", label: "主线", color: "bg-red-500" },
    { value: "sub", label: "支线", color: "bg-blue-500" },
    { value: "character", label: "角色线", color: "bg-green-500" },
    { value: "mystery", label: "悬念线", color: "bg-purple-500" },
];

const STATUSES = [
    { value: "setup", label: "埋设", icon: "○" },
    { value: "developing", label: "发展中", icon: "◐" },
    { value: "climax", label: "高潮", icon: "●" },
    { value: "resolved", label: "已解决", icon: "✓" },
    { value: "abandoned", label: "弃用", icon: "✗" },
];

export function PlotThreadPanel({
    threads,
    onCreateThread,
    onUpdateThread,
    onDeleteThread,
    isCreating,
    isUpdating,
    isDeleting,
}: PlotThreadPanelProps) {
    const [showForm, setShowForm] = useState(false);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [formData, setFormData] = useState<CreateThreadData>({
        name: "",
        description: "",
        threadType: "main",
        priority: 0,
    });

    const handleSubmit = () => {
        if (!formData.name.trim()) return;
        onCreateThread(formData);
        setFormData({ name: "", description: "", threadType: "main", priority: 0 });
        setShowForm(false);
    };

    const getTypeColor = (type: string) => {
        return THREAD_TYPES.find(t => t.value === type)?.color || "bg-gray-500";
    };

    const getTypeLabel = (type: string) => {
        return THREAD_TYPES.find(t => t.value === type)?.label || type;
    };

    const getStatusInfo = (status: string) => {
        return STATUSES.find(s => s.value === status) || { label: status, icon: "?" };
    };

    const groupedThreads = {
        main: threads.filter(t => t.threadType === "main"),
        sub: threads.filter(t => t.threadType === "sub"),
        character: threads.filter(t => t.threadType === "character"),
        mystery: threads.filter(t => t.threadType === "mystery"),
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                        <GitBranch className="h-5 w-5" />
                        剧情线追踪
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        管理主线、支线、角色发展线 ({threads.length})
                    </p>
                </div>
                <Button size="sm" onClick={() => setShowForm(!showForm)}>
                    <Plus className="h-4 w-4 mr-1" />
                    新建剧情线
                </Button>
            </div>

            {/* Create Form */}
            {showForm && (
                <div className="p-4 rounded-xl border bg-card/50 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                        <input
                            type="text"
                            placeholder="剧情线名称 *"
                            value={formData.name}
                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                            className="col-span-2 h-9 px-3 rounded-lg border border-input bg-background text-sm"
                        />
                        <select
                            value={formData.threadType}
                            onChange={e => setFormData({ ...formData, threadType: e.target.value })}
                            className="h-9 px-3 rounded-lg border border-input bg-background text-sm"
                        >
                            {THREAD_TYPES.map(type => (
                                <option key={type.value} value={type.value}>{type.label}</option>
                            ))}
                        </select>
                        <input
                            type="number"
                            placeholder="优先级 (0-100)"
                            value={formData.priority}
                            onChange={e => setFormData({ ...formData, priority: parseInt(e.target.value) || 0 })}
                            className="h-9 px-3 rounded-lg border border-input bg-background text-sm"
                            min={0}
                            max={100}
                        />
                        <textarea
                            placeholder="描述（可选）"
                            value={formData.description}
                            onChange={e => setFormData({ ...formData, description: e.target.value })}
                            className="col-span-2 px-3 py-2 rounded-lg border border-input bg-background text-sm min-h-[60px]"
                        />
                    </div>
                    <div className="flex gap-2">
                        <Button size="sm" onClick={handleSubmit} disabled={isCreating || !formData.name.trim()}>
                            {isCreating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                            创建
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>
                            取消
                        </Button>
                    </div>
                </div>
            )}

            {/* Thread Lists by Type */}
            {threads.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed rounded-xl bg-card/50">
                    <GitBranch className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground font-medium">暂无剧情线</p>
                    <p className="text-xs text-muted-foreground mt-1">点击上方按钮创建第一条剧情线</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {Object.entries(groupedThreads).map(([type, typeThreads]) => {
                        if (typeThreads.length === 0) return null;
                        const typeInfo = THREAD_TYPES.find(t => t.value === type);
                        return (
                            <div key={type} className="space-y-2">
                                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                                    <span className={`w-2 h-2 rounded-full ${typeInfo?.color}`} />
                                    {typeInfo?.label} ({typeThreads.length})
                                </div>
                                <div className="space-y-2">
                                    {typeThreads.map(thread => {
                                        const statusInfo = getStatusInfo(thread.status);
                                        const isExpanded = expandedId === thread.id;
                                        return (
                                            <div
                                                key={thread.id}
                                                className="p-3 rounded-xl border bg-card hover:border-primary/30 transition-colors"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <span
                                                            className={`w-2 h-2 rounded-full ${getTypeColor(thread.threadType)}`}
                                                        />
                                                        <div>
                                                            <div className="font-medium text-sm">{thread.name}</div>
                                                            {thread.description && (
                                                                <div className="text-xs text-muted-foreground line-clamp-1">
                                                                    {thread.description}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        {/* Status selector */}
                                                        <select
                                                            value={thread.status}
                                                            onChange={e => onUpdateThread(thread.id, { status: e.target.value })}
                                                            disabled={isUpdating === thread.id}
                                                            className="h-7 px-2 text-xs rounded-md border border-input bg-background"
                                                        >
                                                            {STATUSES.map(s => (
                                                                <option key={s.value} value={s.value}>
                                                                    {s.icon} {s.label}
                                                                </option>
                                                            ))}
                                                        </select>
                                                        {/* Expand/collapse */}
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-7 w-7"
                                                            onClick={() => setExpandedId(isExpanded ? null : thread.id)}
                                                        >
                                                            {isExpanded ? (
                                                                <ChevronUp className="h-4 w-4" />
                                                            ) : (
                                                                <ChevronDown className="h-4 w-4" />
                                                            )}
                                                        </Button>
                                                        {/* Delete */}
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                                            onClick={() => onDeleteThread(thread.id)}
                                                            disabled={isDeleting === thread.id}
                                                        >
                                                            {isDeleting === thread.id ? (
                                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                            ) : (
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            )}
                                                        </Button>
                                                    </div>
                                                </div>
                                                {/* Expanded: show linked episodes */}
                                                {isExpanded && thread.episodes && thread.episodes.length > 0 && (
                                                    <div className="mt-3 pt-3 border-t space-y-1">
                                                        <div className="text-xs font-medium text-muted-foreground mb-2">
                                                            关联剧集 ({thread.episodes.length})
                                                        </div>
                                                        {thread.episodes.map(ep => (
                                                            <div
                                                                key={ep.id}
                                                                className="flex items-center justify-between text-xs py-1 px-2 rounded bg-muted/50"
                                                            >
                                                                <span>
                                                                    E{ep.project?.episodeNumber ?? "?"}: {ep.project?.name || "Unknown"}
                                                                </span>
                                                                <span className="text-muted-foreground">
                                                                    {ep.touchType === "setup" && "埋设"}
                                                                    {ep.touchType === "advance" && "推进"}
                                                                    {ep.touchType === "payoff" && "回收"}
                                                                    {ep.touchType === "reference" && "提及"}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                                {isExpanded && (!thread.episodes || thread.episodes.length === 0) && (
                                                    <div className="mt-3 pt-3 border-t text-xs text-muted-foreground">
                                                        暂无关联剧集
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
