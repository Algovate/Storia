"use client";

import { useState, useEffect } from "react";
import { Loader2, Clock, Plus, Trash2, Rewind, FastForward } from "lucide-react";
import { Button, useToast } from "@/components/ui";

interface TimelineEvent {
    id: string;
    seriesId: string;
    eventTime: string;
    title: string;
    description?: string | null;
    sortOrder: number;
    projectId?: string | null;
    locationId?: string | null;
    characterIds: string[];
    isFlashback: boolean;
    isFlashforward: boolean;
}

interface TimelinePanelProps {
    seriesId: string;
}

export function TimelinePanel({ seriesId }: TimelinePanelProps) {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [events, setEvents] = useState<TimelineEvent[]>([]);
    const [showForm, setShowForm] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);

    const [formData, setFormData] = useState({
        eventTime: "",
        title: "",
        description: "",
        isFlashback: false,
        isFlashforward: false,
    });

    useEffect(() => {
        fetchEvents();
    }, [seriesId]);

    async function fetchEvents() {
        try {
            const res = await fetch(`/api/series/${seriesId}/timeline`);
            if (res.ok) {
                const data = await res.json();
                setEvents(data || []);
            }
        } catch (error) {
            console.error("Failed to fetch timeline events:", error);
        } finally {
            setIsLoading(false);
        }
    }

    async function handleCreate() {
        if (!formData.title.trim() || !formData.eventTime.trim()) return;
        setIsCreating(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/timeline`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData),
            });
            if (!res.ok) throw new Error("Failed to create");
            const newEvent = await res.json();
            setEvents(prev => [...prev, newEvent]);
            setFormData({ eventTime: "", title: "", description: "", isFlashback: false, isFlashforward: false });
            setShowForm(false);
            toast.success("时间线事件已创建");
        } catch {
            toast.error("创建失败");
        } finally {
            setIsCreating(false);
        }
    }

    async function handleDelete(eventId: string) {
        setIsDeletingId(eventId);
        try {
            const res = await fetch(`/api/series/${seriesId}/timeline/${eventId}`, {
                method: "DELETE",
            });
            if (!res.ok) throw new Error("Failed to delete");
            setEvents(prev => prev.filter(e => e.id !== eventId));
            toast.success("事件已删除");
        } catch {
            toast.error("删除失败");
        } finally {
            setIsDeletingId(null);
        }
    }

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                        <Clock className="h-5 w-5" />
                        故事时间线
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        管理故事内的事件时间线，确保叙事一致性
                    </p>
                </div>
                <Button size="sm" onClick={() => setShowForm(!showForm)}>
                    <Plus className="h-4 w-4 mr-1" />
                    添加事件
                </Button>
            </div>

            {/* Create Form */}
            {showForm && (
                <div className="p-4 rounded-xl border bg-card/50 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                        <input
                            type="text"
                            placeholder="故事时间（如：第1天 早晨） *"
                            value={formData.eventTime}
                            onChange={e => setFormData(p => ({ ...p, eventTime: e.target.value }))}
                            className="h-9 px-3 rounded-lg border border-input bg-background text-sm"
                        />
                        <input
                            type="text"
                            placeholder="事件标题 *"
                            value={formData.title}
                            onChange={e => setFormData(p => ({ ...p, title: e.target.value }))}
                            className="h-9 px-3 rounded-lg border border-input bg-background text-sm"
                        />
                    </div>
                    <textarea
                        placeholder="事件描述（可选）"
                        value={formData.description}
                        onChange={e => setFormData(p => ({ ...p, description: e.target.value }))}
                        className="w-full min-h-[60px] px-3 py-2 rounded-lg border border-input bg-background text-sm resize-none"
                    />
                    <div className="flex items-center gap-4">
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={formData.isFlashback}
                                onChange={e => setFormData(p => ({ ...p, isFlashback: e.target.checked, isFlashforward: false }))}
                                className="rounded"
                            />
                            <Rewind className="h-3.5 w-3.5 text-amber-500" />
                            回忆
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={formData.isFlashforward}
                                onChange={e => setFormData(p => ({ ...p, isFlashforward: e.target.checked, isFlashback: false }))}
                                className="rounded"
                            />
                            <FastForward className="h-3.5 w-3.5 text-purple-500" />
                            预叙
                        </label>
                    </div>
                    <div className="flex gap-2">
                        <Button
                            size="sm"
                            onClick={handleCreate}
                            disabled={isCreating || !formData.title.trim() || !formData.eventTime.trim()}
                        >
                            {isCreating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                            创建
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>
                            取消
                        </Button>
                    </div>
                </div>
            )}

            {/* Timeline */}
            {events.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed rounded-xl bg-card/50">
                    <Clock className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground font-medium">暂无时间线事件</p>
                    <p className="text-xs text-muted-foreground mt-1">点击上方按钮添加故事中的关键事件</p>
                </div>
            ) : (
                <div className="relative">
                    {/* Timeline line */}
                    <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />

                    <div className="space-y-3">
                        {events.map((event, idx) => (
                            <div key={event.id} className="relative pl-10 group">
                                {/* Timeline dot */}
                                <div className={`absolute left-2.5 top-3 w-3 h-3 rounded-full border-2 transition-colors ${event.isFlashback
                                    ? "bg-amber-500 border-amber-500"
                                    : event.isFlashforward
                                        ? "bg-purple-500 border-purple-500"
                                        : "bg-primary border-primary"
                                    }`} />

                                <div className="p-3 rounded-xl border bg-card hover:border-primary/30 transition-colors">
                                    <div className="flex items-start justify-between">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-xs font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                                                    {event.eventTime}
                                                </span>
                                                {event.isFlashback && (
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 flex items-center gap-1">
                                                        <Rewind className="h-3 w-3" />
                                                        回忆
                                                    </span>
                                                )}
                                                {event.isFlashforward && (
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300 flex items-center gap-1">
                                                        <FastForward className="h-3 w-3" />
                                                        预叙
                                                    </span>
                                                )}
                                            </div>
                                            <div className="font-medium text-sm">{event.title}</div>
                                            {event.description && (
                                                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                                    {event.description}
                                                </p>
                                            )}
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-7 w-7 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                            onClick={() => handleDelete(event.id)}
                                            disabled={isDeletingId === event.id}
                                        >
                                            {isDeletingId === event.id ? (
                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            ) : (
                                                <Trash2 className="h-3.5 w-3.5" />
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
