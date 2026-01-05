"use client";

import { useState, useEffect } from "react";
import { Loader2, FileText, Plus, Save, Trash2, CheckCircle, Clock, Sparkles } from "lucide-react";
import { Button, useToast } from "@/components/ui";

interface SeriesOutline {
    id?: string;
    seriesId: string;
    logline: string;
    genre?: string | null;
    targetLength?: number | null;
    rawOutline?: string | null;
    parsedArcs?: string | null;
    episodeBriefs?: EpisodeBrief[];
}

interface EpisodeBrief {
    id: string;
    seriesId: string;
    outlineId: string;
    projectId?: string | null;
    episodeNumber: number;
    title?: string | null;
    synopsis: string;
    goal?: string | null;
    hook?: string | null;
    cliffhanger?: string | null;
    status: string;
}

interface SeriesOutlinePanelProps {
    seriesId: string;
}

const GENRES = [
    { value: "drama", label: "剧情" },
    { value: "comedy", label: "喜剧" },
    { value: "thriller", label: "悬疑" },
    { value: "romance", label: "爱情" },
    { value: "action", label: "动作" },
    { value: "scifi", label: "科幻" },
    { value: "fantasy", label: "奇幻" },
    { value: "horror", label: "恐怖" },
];

const STATUS_BADGES: Record<string, { label: string; class: string; icon: typeof CheckCircle }> = {
    draft: { label: "草稿", class: "bg-muted text-muted-foreground", icon: Clock },
    approved: { label: "已确认", class: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300", icon: CheckCircle },
    generated: { label: "已生成", class: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300", icon: Sparkles },
};

export function SeriesOutlinePanel({ seriesId }: SeriesOutlinePanelProps) {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [hasChanges, setHasChanges] = useState(false);
    const [outline, setOutline] = useState<SeriesOutline | null>(null);
    const [showBriefForm, setShowBriefForm] = useState(false);
    const [isCreatingBrief, setIsCreatingBrief] = useState(false);
    const [isDeletingBriefId, setIsDeletingBriefId] = useState<string | null>(null);
    const [editingBriefId, setEditingBriefId] = useState<string | null>(null);

    const [formData, setFormData] = useState({
        logline: "",
        genre: "",
        targetLength: 12,
        rawOutline: "",
    });

    const [briefFormData, setBriefFormData] = useState({
        title: "",
        synopsis: "",
        goal: "",
        hook: "",
        cliffhanger: "",
    });

    useEffect(() => {
        async function fetchOutline() {
            try {
                const res = await fetch(`/api/series/${seriesId}/outline`);
                if (res.ok) {
                    const data = await res.json();
                    if (data) {
                        setOutline(data);
                        setFormData({
                            logline: data.logline || "",
                            genre: data.genre || "",
                            targetLength: data.targetLength || 12,
                            rawOutline: data.rawOutline || "",
                        });
                    }
                }
            } catch (error) {
                console.error("Failed to fetch outline:", error);
            } finally {
                setIsLoading(false);
            }
        }
        fetchOutline();
    }, [seriesId]);

    const handleSaveOutline = async () => {
        if (!formData.logline.trim()) {
            toast.error("请输入一句话概念（Logline）");
            return;
        }
        setIsSaving(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/outline`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData),
            });
            if (!res.ok) throw new Error("Failed to save");
            const data = await res.json();
            setOutline(data);
            toast.success("大纲已保存");
            setHasChanges(false);
        } catch {
            toast.error("保存失败");
        } finally {
            setIsSaving(false);
        }
    };

    const handleCreateBrief = async () => {
        if (!briefFormData.synopsis.trim()) {
            toast.error("请输入剧情概要");
            return;
        }
        setIsCreatingBrief(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/outline/briefs`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(briefFormData),
            });
            if (!res.ok) throw new Error("Failed to create");
            const newBrief = await res.json();
            setOutline(prev => prev ? {
                ...prev,
                episodeBriefs: [...(prev.episodeBriefs || []), newBrief],
            } : null);
            setBriefFormData({ title: "", synopsis: "", goal: "", hook: "", cliffhanger: "" });
            setShowBriefForm(false);
            toast.success("剧集规划已创建");
        } catch {
            toast.error("创建失败");
        } finally {
            setIsCreatingBrief(false);
        }
    };

    const handleDeleteBrief = async (briefId: string) => {
        setIsDeletingBriefId(briefId);
        try {
            const res = await fetch(`/api/series/${seriesId}/outline/briefs/${briefId}`, {
                method: "DELETE",
            });
            if (!res.ok) throw new Error("Failed to delete");
            setOutline(prev => prev ? {
                ...prev,
                episodeBriefs: prev.episodeBriefs?.filter(b => b.id !== briefId),
            } : null);
            toast.success("剧集规划已删除");
        } catch {
            toast.error("删除失败");
        } finally {
            setIsDeletingBriefId(null);
        }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
        );
    }

    const briefs = outline?.episodeBriefs || [];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                        <FileText className="h-5 w-5" />
                        大纲规划
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        定义系列核心概念与剧集规划
                    </p>
                </div>
            </div>

            {/* Logline & Basic Info */}
            <div className="p-4 rounded-xl border bg-card/50 space-y-4">
                <div>
                    <label className="block text-sm font-medium mb-2">一句话概念 (Logline) *</label>
                    <input
                        type="text"
                        value={formData.logline}
                        onChange={e => { setFormData(prev => ({ ...prev, logline: e.target.value })); setHasChanges(true); }}
                        placeholder="用一句话概括整个系列的核心冲突与吸引点"
                        className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
                    />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium mb-2">类型</label>
                        <select
                            value={formData.genre}
                            onChange={e => { setFormData(prev => ({ ...prev, genre: e.target.value })); setHasChanges(true); }}
                            className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
                        >
                            <option value="">选择类型</option>
                            {GENRES.map(g => (
                                <option key={g.value} value={g.value}>{g.label}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-2">目标集数</label>
                        <input
                            type="number"
                            value={formData.targetLength}
                            onChange={e => { setFormData(prev => ({ ...prev, targetLength: parseInt(e.target.value) || 12 })); setHasChanges(true); }}
                            className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
                            min={1}
                            max={100}
                        />
                    </div>
                </div>
                <div>
                    <label className="block text-sm font-medium mb-2">大纲原文</label>
                    <textarea
                        value={formData.rawOutline}
                        onChange={e => { setFormData(prev => ({ ...prev, rawOutline: e.target.value })); setHasChanges(true); }}
                        placeholder="填写完整的系列大纲，可供 AI 参考拆分剧集..."
                        className="w-full min-h-[120px] px-3 py-2 rounded-lg border border-input bg-background text-sm resize-none"
                    />
                </div>
                {hasChanges && (
                    <div className="flex justify-end">
                        <Button size="sm" onClick={handleSaveOutline} disabled={isSaving}>
                            {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
                            保存大纲
                        </Button>
                    </div>
                )}
            </div>

            {/* Episode Briefs */}
            {outline && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h4 className="font-medium">剧集规划 ({briefs.length}/{formData.targetLength})</h4>
                        <Button size="sm" variant="outline" onClick={() => setShowBriefForm(true)}>
                            <Plus className="h-4 w-4 mr-1" />
                            添加剧集
                        </Button>
                    </div>

                    {/* Brief Creation Form */}
                    {showBriefForm && (
                        <div className="p-4 rounded-xl border bg-card/50 space-y-3">
                            <input
                                type="text"
                                placeholder="剧集标题（可选）"
                                value={briefFormData.title}
                                onChange={e => setBriefFormData(prev => ({ ...prev, title: e.target.value }))}
                                className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm"
                            />
                            <textarea
                                placeholder="剧情概要 *"
                                value={briefFormData.synopsis}
                                onChange={e => setBriefFormData(prev => ({ ...prev, synopsis: e.target.value }))}
                                className="w-full min-h-[80px] px-3 py-2 rounded-lg border border-input bg-background text-sm resize-none"
                            />
                            <div className="grid grid-cols-2 gap-3">
                                <input
                                    type="text"
                                    placeholder="开场钩子"
                                    value={briefFormData.hook}
                                    onChange={e => setBriefFormData(prev => ({ ...prev, hook: e.target.value }))}
                                    className="h-9 px-3 rounded-lg border border-input bg-background text-sm"
                                />
                                <input
                                    type="text"
                                    placeholder="结尾悬念"
                                    value={briefFormData.cliffhanger}
                                    onChange={e => setBriefFormData(prev => ({ ...prev, cliffhanger: e.target.value }))}
                                    className="h-9 px-3 rounded-lg border border-input bg-background text-sm"
                                />
                            </div>
                            <div className="flex gap-2">
                                <Button size="sm" onClick={handleCreateBrief} disabled={isCreatingBrief || !briefFormData.synopsis.trim()}>
                                    {isCreatingBrief ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                                    创建
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => setShowBriefForm(false)}>
                                    取消
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* Brief List */}
                    {briefs.length === 0 ? (
                        <div className="text-center py-8 border-2 border-dashed rounded-xl bg-card/50">
                            <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                            <p className="text-muted-foreground font-medium">暂无剧集规划</p>
                            <p className="text-xs text-muted-foreground mt-1">点击上方按钮添加第一集的规划</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {briefs.map(brief => {
                                const statusInfo = STATUS_BADGES[brief.status] || STATUS_BADGES.draft;
                                const StatusIcon = statusInfo.icon;
                                return (
                                    <div
                                        key={brief.id}
                                        className="p-3 rounded-xl border bg-card hover:border-primary/30 transition-colors group"
                                    >
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start gap-3">
                                                <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-semibold text-sm">
                                                    {brief.episodeNumber}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium text-sm">
                                                            {brief.title || `第 ${brief.episodeNumber} 集`}
                                                        </span>
                                                        <span className={`text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1 ${statusInfo.class}`}>
                                                            <StatusIcon className="h-3 w-3" />
                                                            {statusInfo.label}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                                                        {brief.synopsis}
                                                    </p>
                                                    {(brief.hook || brief.cliffhanger) && (
                                                        <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground">
                                                            {brief.hook && <span>🎣 {brief.hook}</span>}
                                                            {brief.cliffhanger && <span>⏳ {brief.cliffhanger}</span>}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                                    onClick={() => handleDeleteBrief(brief.id)}
                                                    disabled={isDeletingBriefId === brief.id}
                                                >
                                                    {isDeletingBriefId === brief.id ? (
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
                </div>
            )}

            {/* Prompt to save outline first */}
            {!outline && (
                <div className="text-center py-8 border-2 border-dashed rounded-xl bg-card/50">
                    <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground font-medium">请先保存大纲基本信息</p>
                    <p className="text-xs text-muted-foreground mt-1">填写 Logline 后保存，即可开始添加剧集规划</p>
                </div>
            )}
        </div>
    );
}
