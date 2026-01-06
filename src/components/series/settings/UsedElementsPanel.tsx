"use client";

import { useState, useEffect } from "react";
import { Loader2, Package, Plus, Trash2, AlertTriangle, Copy, Sparkles } from "lucide-react";
import { Button, useToast } from "@/components/ui";

interface UsedElement {
    id: string;
    seriesId: string;
    elementType: string;
    description: string;
    firstUsedIn: string;
    usageCount: number;
    variations: Array<{ episodeId: string; howVaried: string }>;
    firstUsedInEpisode?: {
        id: string;
        name: string;
        episodeNumber?: number | null;
    } | null;
}

interface UsedElementsPanelProps {
    seriesId: string;
}

const ELEMENT_TYPES = [
    { value: "plot_device", label: "情节装置", icon: "🎭", color: "bg-amber-500" },
    { value: "revelation", label: "揭示/反转", icon: "💡", color: "bg-purple-500" },
    { value: "location_event", label: "场景事件", icon: "📍", color: "bg-blue-500" },
    { value: "dialogue_pattern", label: "对话模式", icon: "💬", color: "bg-green-500" },
    { value: "character_action", label: "角色行为", icon: "🎬", color: "bg-red-500" },
];

export function UsedElementsPanel({ seriesId }: UsedElementsPanelProps) {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [elements, setElements] = useState<UsedElement[]>([]);
    const [filterType, setFilterType] = useState<string>("");
    const [showForm, setShowForm] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [isDeletingId, setIsDeletingId] = useState<string | null>(null);

    const [formData, setFormData] = useState({
        elementType: "plot_device",
        description: "",
        firstUsedIn: "",
    });

    const [generatingId, setGeneratingId] = useState<string | null>(null);
    const [suggestions, setSuggestions] = useState<Record<string, Array<{ title: string; technique: string; description: string }>>>({});

    useEffect(() => {
        async function fetchElements() {
            try {
                const url = filterType
                    ? `/api/series/${seriesId}/used-elements?type=${filterType}`
                    : `/api/series/${seriesId}/used-elements`;
                const res = await fetch(url);
                if (res.ok) {
                    const data = await res.json();
                    setElements(data || []);
                }
            } catch (error) {
                console.error("Failed to fetch used elements:", error);
            } finally {
                setIsLoading(false);
            }
        }
        fetchElements();
    }, [seriesId, filterType]);

    async function handleGenerateVariations(elementId: string) {
        if (suggestions[elementId]) {
            // Toggle visibility if already fetched? For now just return
            return;
        }

        setGeneratingId(elementId);
        try {
            const res = await fetch(`/api/series/${seriesId}/used-elements/${elementId}/variations`, {
                method: "POST",
            });
            if (!res.ok) throw new Error("Failed to generate");
            const data = await res.json();
            setSuggestions(prev => ({
                ...prev,
                [elementId]: data.suggestions
            }));
            toast.success("变奏建议已生成");
        } catch {
            toast.error("生成建议失败");
        } finally {
            setGeneratingId(null);
        }
    }

    async function handleCreate() {
        if (!formData.description.trim()) return;
        setIsCreating(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/used-elements`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...formData,
                    firstUsedIn: formData.firstUsedIn || seriesId,
                }),
            });
            if (!res.ok) throw new Error("Failed to create");
            const newElement = await res.json();

            if (newElement.isDuplicate) {
                toast.warning("检测到类似元素，已更新使用次数");
                setElements(prev => prev.map(e => e.id === newElement.id ? newElement : e));
            } else {
                setElements(prev => [newElement, ...prev]);
                toast.success("已使用元素已记录");
            }

            setFormData({ elementType: "plot_device", description: "", firstUsedIn: "" });
            setShowForm(false);
        } catch {
            toast.error("创建失败");
        } finally {
            setIsCreating(false);
        }
    }

    async function handleDelete(elementId: string) {
        setIsDeletingId(elementId);
        try {
            const res = await fetch(`/api/series/${seriesId}/used-elements/${elementId}`, {
                method: "DELETE",
            });
            if (!res.ok) throw new Error("Failed to delete");
            setElements(prev => prev.filter(e => e.id !== elementId));
            toast.success("已删除");
        } catch {
            toast.error("删除失败");
        } finally {
            setIsDeletingId(null);
        }
    }

    const getTypeInfo = (type: string) => {
        return ELEMENT_TYPES.find(t => t.value === type) || ELEMENT_TYPES[0];
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
        );
    }

    // Group elements by type
    const groupedElements = elements.reduce((acc, el) => {
        if (!acc[el.elementType]) {
            acc[el.elementType] = [];
        }
        acc[el.elementType].push(el);
        return acc;
    }, {} as Record<string, UsedElement[]>);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                        <Package className="h-5 w-5" />
                        已使用元素
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        追踪已使用的情节设备，避免重复
                    </p>
                </div>
                <Button size="sm" onClick={() => setShowForm(!showForm)}>
                    <Plus className="h-4 w-4 mr-1" />
                    记录元素
                </Button>
            </div>

            {/* Filter */}
            <div className="flex gap-2 flex-wrap">
                <button
                    onClick={() => setFilterType("")}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${!filterType ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted/80"
                        }`}
                >
                    全部 ({elements.length})
                </button>
                {ELEMENT_TYPES.map(type => {
                    const count = groupedElements[type.value]?.length || 0;
                    return (
                        <button
                            key={type.value}
                            onClick={() => setFilterType(type.value)}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors flex items-center gap-1 ${filterType === type.value
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted hover:bg-muted/80"
                                }`}
                        >
                            <span>{type.icon}</span>
                            {type.label} ({count})
                        </button>
                    );
                })}
            </div>

            {/* Create Form */}
            {showForm && (
                <div className="p-4 rounded-xl border bg-card/50 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                        <select
                            value={formData.elementType}
                            onChange={e => setFormData(p => ({ ...p, elementType: e.target.value }))}
                            className="h-9 px-3 rounded-lg border border-input bg-background text-sm"
                        >
                            {ELEMENT_TYPES.map(type => (
                                <option key={type.value} value={type.value}>
                                    {type.icon} {type.label}
                                </option>
                            ))}
                        </select>
                        <input
                            type="text"
                            placeholder="首次使用的剧集ID（可选）"
                            value={formData.firstUsedIn}
                            onChange={e => setFormData(p => ({ ...p, firstUsedIn: e.target.value }))}
                            className="h-9 px-3 rounded-lg border border-input bg-background text-sm"
                        />
                    </div>
                    <textarea
                        placeholder="描述这个元素（如：主角发现关键证据藏在书中）"
                        value={formData.description}
                        onChange={e => setFormData(p => ({ ...p, description: e.target.value }))}
                        className="w-full min-h-[80px] px-3 py-2 rounded-lg border border-input bg-background text-sm resize-none"
                    />
                    <div className="flex gap-2">
                        <Button
                            size="sm"
                            onClick={handleCreate}
                            disabled={isCreating || !formData.description.trim()}
                        >
                            {isCreating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                            记录
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>
                            取消
                        </Button>
                    </div>
                </div>
            )}

            {/* Elements List */}
            {elements.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed rounded-xl bg-card/50">
                    <Package className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground font-medium">暂无已使用元素</p>
                    <p className="text-xs text-muted-foreground mt-1">记录故事中使用的情节设备，避免后续重复使用</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {elements.map(element => {
                        const typeInfo = getTypeInfo(element.elementType);
                        const elementSuggestions = suggestions[element.id];

                        return (
                            <div
                                key={element.id}
                                className="p-3 rounded-xl border bg-card hover:border-primary/30 transition-colors group"
                            >
                                <div className="flex items-start justify-between">
                                    <div className="flex items-start gap-3 w-full">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white text-sm shrink-0 ${typeInfo.color}`}>
                                            {typeInfo.icon}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-xs font-medium text-muted-foreground">
                                                    {typeInfo.label}
                                                </span>
                                                {element.usageCount > 1 && (
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 flex items-center gap-1">
                                                        <Copy className="h-3 w-3" />
                                                        使用 {element.usageCount} 次
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-sm">{element.description}</p>
                                            {element.firstUsedInEpisode && (
                                                <p className="text-xs text-muted-foreground mt-1">
                                                    首见于：E{element.firstUsedInEpisode.episodeNumber || "?"}
                                                    {element.firstUsedInEpisode.name}
                                                </p>
                                            )}

                                            {/* Variations Tags */}
                                            {element.variations.length > 0 && (
                                                <div className="mt-2 flex flex-wrap gap-1">
                                                    {element.variations.map((v, i) => (
                                                        <span
                                                            key={i}
                                                            className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground"
                                                        >
                                                            {v.howVaried}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}

                                            {/* AI Suggestions AI Display */}
                                            {elementSuggestions && (
                                                <div className="mt-3 bg-primary/5 rounded-lg p-3 text-sm">
                                                    <div className="text-xs font-semibold text-primary mb-2 flex items-center gap-1">
                                                        <Sparkles className="h-3 w-3" />
                                                        AI 变奏建议
                                                    </div>
                                                    <div className="space-y-2">
                                                        {elementSuggestions.map((s, idx) => (
                                                            <div key={idx} className="bg-background/80 p-2 rounded border text-xs">
                                                                <span className="font-semibold text-primary/80">[{s.technique}] {s.title}</span>
                                                                <p className="mt-0.5 text-muted-foreground">{s.description}</p>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex flex-col items-end gap-1">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="h-7 px-2 text-xs text-primary bg-primary/10 hover:bg-primary/20"
                                            onClick={() => handleGenerateVariations(element.id)}
                                            disabled={generatingId === element.id}
                                        >
                                            {generatingId === element.id ? (
                                                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                            ) : (
                                                <Sparkles className="h-3 w-3 mr-1" />
                                            )}
                                            {suggestions[element.id] ? "刷新建议" : "AI 建议"}
                                        </Button>

                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-7 w-7 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                            onClick={() => handleDelete(element.id)}
                                            disabled={isDeletingId === element.id}
                                        >
                                            {isDeletingId === element.id ? (
                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            ) : (
                                                <Trash2 className="h-3.5 w-3.5" />
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Duplicate Warning */}
            {elements.filter(e => e.usageCount > 2).length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 flex items-start gap-3">
                    <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5" />
                    <div className="text-sm text-amber-800 dark:text-amber-200">
                        <p className="font-medium">部分元素使用频率较高</p>
                        <p className="text-xs mt-1 opacity-80">
                            考虑为重复使用的元素添加变奏，如：视角轮换、赌注升级、时空变换
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
