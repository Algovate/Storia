"use client";

import { useState } from "react";
import { Loader2, FileText, Plus, CheckCircle, Clock, Sparkles, Trash2 } from "lucide-react";
import { Button, useToast } from "@/components/ui";
import { useSeriesOutline } from "@/hooks/useSeriesOutline";
import { useEpisodeBriefs } from "@/hooks/useEpisodeBriefs";
import { SeriesOutlineForm } from "@/components/series/planning/SeriesOutlineForm";



interface SeriesOutlinePanelProps {
    seriesId: string;
}

import { Save } from "lucide-react";

// const GENRES... removed as it is now in internal component or we can pass it if component allows
// Actually SeriesOutlineForm has its own inputs but currently doesn't expose GENRES customization easily 
// unless we check its code. 
// Checking SeriesOutlineForm code (previously SeriesOutlinePanel): it has hardcoded inputs but not a Select for Genre?
// Wait, looking at previous view_file of SeriesOutlinePanel.tsx:
// It has: 
// <input type="text" placeholder="例如：科幻, 悬疑" value={outline.genre} ... />
// The settings page had a SELECT. 
// Unification Moment: The settings page had a Select with predefined genres. The planning page had a Text Input.
// I should probably update SeriesOutlineForm to use a Select if I want to keep that functionality, OR allow free text.
// Given the Planning page's "Text Input" is more flexible, reverting to Text Input is acceptable for now.
// Or better, I can keep the GENRES list here and maybe eventually pass it down, but for now I'll just remove the unused list.

const STATUS_BADGES: Record<string, { label: string; class: string; icon: typeof CheckCircle }> = {
    draft: { label: "草稿", class: "bg-muted text-muted-foreground", icon: Clock },
    approved: { label: "已确认", class: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300", icon: CheckCircle },
    generated: { label: "已生成", class: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300", icon: Sparkles },
};

export function SeriesOutlinePanel({ seriesId }: SeriesOutlinePanelProps) {
    const toast = useToast();

    // Use shared hooks
    const {
        outline,
        isLoading: isOutlineLoading,
        isSaving: isOutlineSaving,
        updateOutline,
        saveOutline,
    } = useSeriesOutline({ seriesId });

    const {
        briefs,
        isLoading: isBriefsLoading,
        addBrief,
        deleteBrief,
        updateBrief,
        refreshBriefs
    } = useEpisodeBriefs({ seriesId });

    const [showBriefForm, setShowBriefForm] = useState(false);
    const [isCreatingBrief, setIsCreatingBrief] = useState(false);
    const [isDeletingBriefId, setIsDeletingBriefId] = useState<string | null>(null);

    const [briefFormData, setBriefFormData] = useState({
        title: "",
        synopsis: "",
        goal: "",
        hook: "",
        cliffhanger: "",
    });

    const handleSaveOutline = async () => {
        const result = await saveOutline();
        if (result.success) {
            toast.success("大纲已保存");
        } else if (result.message) {
            toast.error(result.message);
        }
    };

    const handleCreateBrief = async () => {
        if (!briefFormData.synopsis.trim()) {
            toast.error("请输入剧情概要");
            return;
        }
        setIsCreatingBrief(true);
        try {
            // First ensure we have an outline ID (which we should if we are here)
            if (!outline.id) {
                const saveResult = await saveOutline();
                if (!saveResult.success) {
                    throw new Error("请先保存大纲基本信息");
                }
            }

            // Manually creating brief via hook logic isn't directly exposed as "create with data", 
            // but the hook exposes addBrief which creates a basic one. 
            // However, the hook's addBrief is simple. Let's adapt or use the API directly for this specific form if needed
            // OR reuse the hook's addBrief and then update it.  
            // BUT, looking at hook source, `addBrief` takes no args and creates a default one.
            // The existing code here has a custom form. 
            // To properly refactor, we should probably stick to the hook's generated style OR accept that this component
            // does things slightly differently. 
            // For now, let's keep the local create logic but simpler, OR ideally, use the hook.
            // The hook `addBrief` creates a blank one. 
            // Let's look at `useEpisodeBriefs.ts`: it calls POST /api/series/.../briefs with minimal data.

            // For this refactor to be "clean", I should probably use `addBrief` from the hook but it doesn't support custom data yet.
            // I'll stick to a direct fetch here for creation to match current behavior, 
            // BUT I should use `refreshBriefs` from the hook instead of local state.

            // actually, wait, I can use updateBrief after addBrief if I wanted, but that's 2 calls.
            // Let's just use direct fetch for creation for now to minimize risk, but use the hook variables for the list.

            const res = await fetch(`/api/series/${seriesId}/outline/briefs`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(briefFormData),
            });
            if (!res.ok) throw new Error("Failed to create");

            await refreshBriefs();

            setBriefFormData({ title: "", synopsis: "", goal: "", hook: "", cliffhanger: "" });
            setShowBriefForm(false);
            toast.success("剧集规划已创建");
        } catch (e: any) {
            toast.error(e.message || "创建失败");
        } finally {
            setIsCreatingBrief(false);
        }
    };

    const handleDeleteBrief = async (briefId: string) => {
        setIsDeletingBriefId(briefId);
        try {
            await deleteBrief(briefId);
        } finally {
            setIsDeletingBriefId(null);
        }
    };

    const isLoading = isOutlineLoading || isBriefsLoading;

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
                        <FileText className="h-5 w-5" />
                        大纲规划
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        定义系列核心概念与剧集规划
                    </p>
                </div>
            </div>

            {/* Logline & Basic Info - Using Shared Component */}
            <div className="p-4 rounded-xl border bg-card/50">
                <SeriesOutlineForm
                    outline={outline}
                    onChange={updateOutline}
                    isSaving={isOutlineSaving}
                // No onClose here since it's a dedicated page
                />

                <div className="mt-4 flex justify-end">
                    <Button size="sm" onClick={handleSaveOutline} disabled={isOutlineSaving}>
                        {isOutlineSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
                        保存大纲
                    </Button>
                </div>
            </div>

            {/* Episode Briefs */}
            {outline.logline && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h4 className="font-medium">剧集规划 ({briefs.length}/{outline.targetLength || 12})</h4>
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
            {!outline.logline && !outline.rawOutline && (
                <div className="text-center py-8 border-2 border-dashed rounded-xl bg-card/50">
                    <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground font-medium">请先保存大纲基本信息</p>
                    <p className="text-xs text-muted-foreground mt-1">填写 Logline 后保存，即可开始添加剧集规划</p>
                </div>
            )}
        </div>
    );
}
