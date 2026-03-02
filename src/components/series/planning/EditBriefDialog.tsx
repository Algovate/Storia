"use client";

import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import { EpisodeBrief } from "@/types/planning";

interface EditBriefDialogProps {
    brief: EpisodeBrief | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSave: (id: string, data: Partial<EpisodeBrief>) => Promise<void>;
    onDirtyChange?: (isDirty: boolean) => void;
}

export interface EditBriefDialogHandle {
    saveDraft: () => Promise<boolean>;
    discardDraft: () => void;
    isDirty: () => boolean;
}

export const EditBriefDialog = forwardRef<EditBriefDialogHandle, EditBriefDialogProps>(function EditBriefDialog({
    brief,
    open,
    onOpenChange,
    onSave,
    onDirtyChange,
}, ref) {
    const [isLoading, setIsLoading] = useState(false);
    const [formData, setFormData] = useState({
        title: "",
        synopsis: "",
        goal: "",
        cliffhanger: "",
        hook: "",
    });
    const [baselineData, setBaselineData] = useState(formData);

    // Reset form when brief changes
    useEffect(() => {
        if (brief) {
            const nextFormData = {
                title: brief.title || "",
                synopsis: brief.synopsis || "",
                goal: brief.goal || "",
                cliffhanger: brief.cliffhanger || "",
                hook: brief.hook || "",
            };
            setFormData(nextFormData);
            setBaselineData(nextFormData);
        }
    }, [brief]);

    const isDirty = useMemo(() => JSON.stringify(formData) !== JSON.stringify(baselineData), [baselineData, formData]);

    useEffect(() => {
        onDirtyChange?.(open && isDirty);
    }, [isDirty, onDirtyChange, open]);

    const saveDraft = async (): Promise<boolean> => {
        if (!brief) return false;
        setIsLoading(true);
        try {
            await onSave(brief.id, formData);
            setBaselineData(formData);
            onOpenChange(false);
            return true;
        } catch (error) {
            console.error("Failed to save brief:", error);
            return false;
        } finally {
            setIsLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        await saveDraft();
    };

    useImperativeHandle(ref, () => ({
        saveDraft,
        discardDraft: () => onOpenChange(false),
        isDirty: () => isDirty,
    }), [isDirty, onOpenChange]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange} className="sm:max-w-4xl">
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>编辑分集规划</DialogTitle>
                    <DialogDescription>
                        修改分集 {brief?.episodeNumber} 的大纲信息
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-6 py-6">
                    {/* Title Section - Full Width */}
                    <div className="space-y-3">
                        <Label htmlFor="title" className="text-lg font-semibold">分集标题</Label>
                        <Input
                            id="title"
                            value={formData.title}
                            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                            placeholder="例如：初遇神秘人"
                            className="text-xl py-6 font-medium tracking-tight"
                        />
                    </div>

                    {/* Main Content Grid */}
                    <div className="grid grid-cols-12 gap-8">
                        {/* Left Column: Synopsis (Main) */}
                        <div className="col-span-8 space-y-3">
                            <Label htmlFor="synopsis" className="text-base font-semibold">剧情梗概</Label>
                            <Textarea
                                id="synopsis"
                                value={formData.synopsis}
                                onChange={(e) => setFormData({ ...formData, synopsis: e.target.value })}
                                placeholder="描述本集的主要剧情发展..."
                                className="min-h-[400px] text-base leading-relaxed resize-none p-4"
                            />
                        </div>

                        {/* Right Column: Metadata (Side) */}
                        <div className="col-span-4 space-y-6">
                            <div className="p-4 rounded-lg bg-muted/30 border space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="hook" className="text-base font-semibold">钩子 (Hook)</Label>
                                    <Textarea
                                        id="hook"
                                        value={formData.hook || ''}
                                        onChange={(e) => setFormData({ ...formData, hook: e.target.value })}
                                        placeholder="吸引观众的开头或亮点"
                                        className="min-h-[100px] resize-none"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="goal" className="text-base font-semibold">核心目标 (Goal)</Label>
                                    <Textarea
                                        id="goal"
                                        value={formData.goal}
                                        onChange={(e) => setFormData({ ...formData, goal: e.target.value })}
                                        placeholder="主角在本集的目标"
                                        className="min-h-[120px] resize-none"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="cliffhanger" className="text-base font-semibold">悬念设置 (Cliffhanger)</Label>
                                    <Textarea
                                        id="cliffhanger"
                                        value={formData.cliffhanger}
                                        onChange={(e) => setFormData({ ...formData, cliffhanger: e.target.value })}
                                        placeholder="留给下一集的悬念"
                                        className="min-h-[120px] resize-none"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            取消
                        </Button>
                        <Button type="submit" disabled={isLoading}>
                            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            保存修改
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
});
