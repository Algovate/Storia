"use client";

import { useState, useEffect, useCallback } from "react";
import { Loader2, GitBranch, Plus, Link2, Unlink } from "lucide-react";
import { Button, useToast } from "@/components/ui";

interface PlotThread {
    id: string;
    name: string;
    description?: string | null;
    threadType: string;
    status: string;
    priority: number;
    link?: {
        id: string;
        touchType: string;
        significance?: string | null;
        notes?: string | null;
    } | null;
}

interface PlotThreadLinkerProps {
    episodeId: string;
    seriesId: string | null;
}

const THREAD_TYPES: Record<string, { label: string; color: string }> = {
    main: { label: "主线", color: "bg-red-500" },
    sub: { label: "支线", color: "bg-blue-500" },
    character: { label: "角色线", color: "bg-green-500" },
    mystery: { label: "悬念线", color: "bg-purple-500" },
};

const TOUCH_TYPES = [
    { value: "setup", label: "埋设", description: "首次引入这条剧情线" },
    { value: "advance", label: "推进", description: "推动剧情线发展" },
    { value: "payoff", label: "回收", description: "解决或揭示结果" },
    { value: "reference", label: "提及", description: "轻微提及或暗示" },
];

const SIGNIFICANCE = [
    { value: "minor", label: "次要" },
    { value: "moderate", label: "中等" },
    { value: "major", label: "重要" },
];

export function PlotThreadLinker({ episodeId, seriesId }: PlotThreadLinkerProps) {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [linkedThreads, setLinkedThreads] = useState<PlotThread[]>([]);
    const [availableThreads, setAvailableThreads] = useState<PlotThread[]>([]);
    const [showLinkForm, setShowLinkForm] = useState(false);
    const [isLinking, setIsLinking] = useState(false);
    const [isUnlinking, setIsUnlinking] = useState<string | null>(null);

    const [linkForm, setLinkForm] = useState({
        threadId: "",
        touchType: "advance" as string,
        significance: "moderate" as string,
    });

    const fetchThreads = useCallback(async () => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}/plot-threads`);
            if (res.ok) {
                const data = await res.json();
                setLinkedThreads(data.linked || []);
                setAvailableThreads(data.available || []);
            }
        } catch (error) {
            console.error("Failed to fetch plot threads:", error);
            toast.error("加载剧情线失败");
        } finally {
            setIsLoading(false);
        }
    }, [episodeId, toast]);


    useEffect(() => {
        if (!seriesId) {
            setIsLoading(false);
            return;
        }
        fetchThreads();
    }, [episodeId, seriesId, fetchThreads]);

    async function handleLink() {
        if (!linkForm.threadId) return;
        setIsLinking(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/plot-threads`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(linkForm),
            });
            if (!res.ok) throw new Error("关联失败");
            await fetchThreads();
            setShowLinkForm(false);
            setLinkForm({ threadId: "", touchType: "advance", significance: "moderate" });
            toast.success("剧情线已关联");
        } catch {
            toast.error("关联失败");
        } finally {
            setIsLinking(false);
        }
    }

    async function handleUnlink(threadId: string) {
        setIsUnlinking(threadId);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/plot-threads?threadId=${threadId}`, {
                method: "DELETE",
            });
            if (!res.ok) throw new Error("取消关联失败");
            await fetchThreads();
            toast.success("已取消关联");
        } catch {
            toast.error("取消关联失败");
        } finally {
            setIsUnlinking(null);
        }
    }

    if (!seriesId) {
        return (
            <div className="p-4 rounded-xl border bg-muted/30 text-center">
                <GitBranch className="h-6 w-6 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">剧集未关联系列，无法管理剧情线</p>
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h4 className="font-medium flex items-center gap-2">
                        <GitBranch className="h-4 w-4" />
                        剧情线关联
                    </h4>
                    <p className="text-xs text-muted-foreground">
                        管理本集与系列剧情线的关系
                    </p>
                </div>
                {availableThreads.length > 0 && (
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShowLinkForm(!showLinkForm)}
                    >
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        关联剧情线
                    </Button>
                )}
            </div>

            {/* Link Form */}
            {showLinkForm && (
                <div className="p-3 rounded-lg border bg-card/50 space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                        <select
                            value={linkForm.threadId}
                            onChange={(e) => setLinkForm((p) => ({ ...p, threadId: e.target.value }))}
                            className="col-span-3 h-9 px-3 rounded-md border border-input bg-background text-sm"
                        >
                            <option value="">选择剧情线…</option>
                            {availableThreads.map((t) => (
                                <option key={t.id} value={t.id}>
                                    [{THREAD_TYPES[t.threadType]?.label}] {t.name}
                                </option>
                            ))}
                        </select>
                        <select
                            value={linkForm.touchType}
                            onChange={(e) => setLinkForm((p) => ({ ...p, touchType: e.target.value }))}
                            className="h-9 px-3 rounded-md border border-input bg-background text-sm"
                        >
                            {TOUCH_TYPES.map((t) => (
                                <option key={t.value} value={t.value}>
                                    {t.label}
                                </option>
                            ))}
                        </select>
                        <select
                            value={linkForm.significance}
                            onChange={(e) => setLinkForm((p) => ({ ...p, significance: e.target.value }))}
                            className="h-9 px-3 rounded-md border border-input bg-background text-sm"
                        >
                            {SIGNIFICANCE.map((s) => (
                                <option key={s.value} value={s.value}>
                                    {s.label}
                                </option>
                            ))}
                        </select>
                        <div className="flex gap-2">
                            <Button
                                size="sm"
                                onClick={handleLink}
                                disabled={isLinking || !linkForm.threadId}
                            >
                                {isLinking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "确定"}
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setShowLinkForm(false)}>
                                取消
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Linked Threads */}
            {linkedThreads.length === 0 ? (
                <div className="text-center py-6 border-2 border-dashed rounded-lg">
                    <Link2 className="h-6 w-6 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">暂无关联剧情线</p>
                    {availableThreads.length > 0 && (
                        <p className="text-xs text-muted-foreground">点击上方按钮添加</p>
                    )}
                </div>
            ) : (
                <div className="space-y-2">
                    {linkedThreads.map((thread) => {
                        const typeInfo = THREAD_TYPES[thread.threadType] || { label: thread.threadType, color: "bg-gray-500" };
                        const touchInfo = TOUCH_TYPES.find((t) => t.value === thread.link?.touchType);
                        return (
                            <div
                                key={thread.id}
                                className="flex items-center justify-between p-3 rounded-lg border bg-card hover:border-primary/30 transition-colors group"
                            >
                                <div className="flex items-center gap-3">
                                    <span className={`w-2 h-2 rounded-full ${typeInfo.color}`} />
                                    <div>
                                        <div className="text-sm font-medium">{thread.name}</div>
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <span>{typeInfo.label}</span>
                                            <span>·</span>
                                            <span className="text-primary">{touchInfo?.label || thread.link?.touchType}</span>
                                            {thread.link?.significance && (
                                                <>
                                                    <span>·</span>
                                                    <span>{SIGNIFICANCE.find((s) => s.value === thread.link?.significance)?.label}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={() => handleUnlink(thread.id)}
                                    disabled={isUnlinking === thread.id}
                                >
                                    {isUnlinking === thread.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Unlink className="h-3.5 w-3.5" />
                                    )}
                                </Button>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Available threads hint */}
            {availableThreads.length > 0 && linkedThreads.length > 0 && (
                <p className="text-xs text-muted-foreground text-center">
                    还有 {availableThreads.length} 条未关联的剧情线可添加
                </p>
            )}
        </div>
    );
}
