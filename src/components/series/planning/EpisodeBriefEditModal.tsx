"use client";

import { useState, useEffect } from "react";
import { X, Loader2, Sparkles, Link2 } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    Button,
    Label,
    Input,
    Textarea,
} from "@/components/ui";
import type { EpisodeBrief, EpisodeBriefStatus } from "@/types/planning";
import { getLinkedEpisodeId, hasLinkedEpisode } from "@/lib/utils/episodeBriefLink";

interface EpisodeBriefEditModalProps {
    brief: EpisodeBrief | null;
    open: boolean;
    onClose: () => void;
    onSave: (id: string, data: Partial<EpisodeBrief>) => Promise<boolean>;
}

const STATUS_OPTIONS: Array<{ value: EpisodeBriefStatus; label: string; color: string }> = [
    { value: "draft", label: "草稿", color: "bg-muted text-muted-foreground" },
    { value: "approved", label: "已审核", color: "bg-green-500/10 text-green-600" },
    { value: "generated", label: "已生成", color: "bg-blue-500/10 text-blue-600" },
];

export function EpisodeBriefEditModal({
    brief,
    open,
    onClose,
    onSave,
}: EpisodeBriefEditModalProps) {
    const [formState, setFormState] = useState({
        title: "",
        synopsis: "",
        goal: "",
        hook: "",
        cliffhanger: "",
        status: "draft" as EpisodeBriefStatus,
    });
    const [isSaving, setIsSaving] = useState(false);
    const linkedEpisodeId = brief ? getLinkedEpisodeId(brief) : null;

    // Sync form state when brief changes
    useEffect(() => {
        if (brief) {
            setFormState({
                title: brief.title || "",
                synopsis: brief.synopsis || "",
                goal: brief.goal || "",
                hook: brief.hook || "",
                cliffhanger: brief.cliffhanger || "",
                status: brief.status,
            });
        }
    }, [brief]);

    const handleSave = async () => {
        if (!brief) return;
        setIsSaving(true);
        try {
            const success = await onSave(brief.id, formState);
            if (success) {
                onClose();
            }
        } finally {
            setIsSaving(false);
        }
    };

    const updateField = <K extends keyof typeof formState>(
        field: K,
        value: (typeof formState)[K]
    ) => {
        setFormState((prev) => ({ ...prev, [field]: value }));
    };

    if (!brief) return null;

    return (
        <Dialog open={open} onOpenChange={onClose} className="max-w-2xl">
            <DialogContent className="max-h-[85vh] overflow-y-auto custom-scrollbar">
                <DialogHeader className="flex flex-row items-start justify-between">
                    <div>
                        <DialogTitle className="flex items-center gap-2">
                            <span className="text-muted-foreground font-mono text-sm">
                                E{brief.episodeNumber}
                            </span>
                            编辑分集规划
                        </DialogTitle>
                        <p className="text-sm text-muted-foreground mt-1">
                            修改分集的标题、剧情简介和叙事要素
                        </p>
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 -mt-2 -mr-2"
                        onClick={onClose}
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </DialogHeader>

                <div className="space-y-6 py-2">
                    {/* Status & Meta Info */}
                    <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-muted/30 border">
                        <div className="flex items-center gap-3">
                            <Label className="text-sm">状态</Label>
                            <div className="flex gap-1">
                                {STATUS_OPTIONS.map((opt) => (
                                    <button
                                        key={opt.value}
                                        onClick={() => updateField("status", opt.value)}
                                        className={`px-3 py-1 text-xs rounded-full border transition-all ${formState.status === opt.value
                                                ? `${opt.color} border-current font-medium`
                                                : "border-transparent hover:bg-muted"
                                            }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* AI Badge */}
                        {brief.splitMethod === "ai" && (
                            <span className="text-xs px-2 py-1 rounded-full bg-purple-500/10 text-purple-500 border border-purple-500/20 flex items-center gap-1">
                                <Sparkles className="h-3 w-3" />
                                AI 生成
                                {brief.splitConfidence && (
                                    <span className="opacity-70">
                                        {Math.round(brief.splitConfidence * 100)}%
                                    </span>
                                )}
                            </span>
                        )}

                        {/* Episode Link */}
                        {brief && hasLinkedEpisode(brief) && linkedEpisodeId && (
                            <a
                                href={`/episodes/${linkedEpisodeId}/panels`}
                                className="text-xs text-primary hover:underline flex items-center gap-1"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                <Link2 className="h-3 w-3" />
                                查看剧集
                            </a>
                        )}
                    </div>

                    {/* Title */}
                    <div className="space-y-2">
                        <Label htmlFor="title">分集标题</Label>
                        <Input
                            id="title"
                            placeholder={`第 ${brief.episodeNumber} 集`}
                            value={formState.title}
                            onChange={(e) => updateField("title", e.target.value)}
                        />
                    </div>

                    {/* Synopsis - Main Field */}
                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <Label htmlFor="synopsis">剧情简介 *</Label>
                            <span className="text-xs text-muted-foreground">
                                {formState.synopsis.length} 字
                            </span>
                        </div>
                        <Textarea
                            id="synopsis"
                            placeholder="描述这一集的主要剧情发展..."
                            value={formState.synopsis}
                            onChange={(e) => updateField("synopsis", e.target.value)}
                            className="min-h-[150px] resize-y"
                        />
                    </div>

                    {/* Narrative Elements - Collapsible Group */}
                    <div className="space-y-4 pt-4 border-t">
                        <h4 className="text-sm font-medium text-muted-foreground">
                            叙事要素（可选）
                        </h4>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Goal */}
                            <div className="space-y-2">
                                <Label htmlFor="goal" className="text-xs">
                                    本集目标 (Goal)
                                </Label>
                                <Input
                                    id="goal"
                                    placeholder="角色在本集要达成什么？"
                                    value={formState.goal}
                                    onChange={(e) => updateField("goal", e.target.value)}
                                    className="text-sm"
                                />
                            </div>

                            {/* Hook */}
                            <div className="space-y-2">
                                <Label htmlFor="hook" className="text-xs">
                                    开篇钩子 (Hook)
                                </Label>
                                <Input
                                    id="hook"
                                    placeholder="如何吸引观众继续观看？"
                                    value={formState.hook}
                                    onChange={(e) => updateField("hook", e.target.value)}
                                    className="text-sm"
                                />
                            </div>
                        </div>

                        {/* Cliffhanger */}
                        <div className="space-y-2">
                            <Label htmlFor="cliffhanger" className="text-xs">
                                结尾悬念 (Cliffhanger)
                            </Label>
                            <Textarea
                                id="cliffhanger"
                                placeholder="本集结尾留下什么悬念引导下一集？"
                                value={formState.cliffhanger}
                                onChange={(e) => updateField("cliffhanger", e.target.value)}
                                className="min-h-[80px] resize-y text-sm"
                            />
                        </div>
                    </div>
                </div>

                <DialogFooter className="border-t pt-4">
                    <Button variant="outline" onClick={onClose} disabled={isSaving}>
                        取消
                    </Button>
                    <Button onClick={handleSave} disabled={isSaving}>
                        {isSaving ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                保存中...
                            </>
                        ) : (
                            "保存更改"
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
