"use client";

import { useState, useEffect } from "react";
import { StoryArc } from "@/lib/ai/story/types";
import { Button } from "@/components/ui/Button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";

interface EditArcDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    arc: StoryArc | null;
    onSave: (updatedArc: StoryArc) => void;
}

export function EditArcDialog({ open, onOpenChange, arc, onSave }: EditArcDialogProps) {
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [suggestedEpisodes, setSuggestedEpisodes] = useState<number>(0);

    useEffect(() => {
        if (arc) {
            setName(arc.name);
            setDescription(arc.description || "");
            setSuggestedEpisodes(arc.suggestedEpisodes || 0);
        }
    }, [arc, open]);

    const handleSave = () => {
        if (!arc) return;

        const updatedArc: StoryArc = {
            ...arc,
            name,
            description,
            suggestedEpisodes
        };

        onSave(updatedArc);
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[800px]">
                <DialogHeader>
                    <DialogTitle>编辑剧情篇章</DialogTitle>
                    <DialogDescription>
                        修改篇章的标题、描述和预估集数。这些信息将用于指导 AI 生成分集。
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-6 py-4">
                    <div className="grid grid-cols-4 gap-4">
                        <div className="col-span-3 grid gap-2">
                            <Label htmlFor="name">篇章标题</Label>
                            <Input
                                id="name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="例如：初遇与冲突"
                                className="font-medium"
                            />
                        </div>
                        <div className="col-span-1 grid gap-2">
                            <Label htmlFor="episodes">预计集数</Label>
                            <Input
                                id="episodes"
                                type="number"
                                value={suggestedEpisodes}
                                onChange={(e) => setSuggestedEpisodes(Number(e.target.value))}
                                min={1}
                            />
                        </div>
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="description">剧情描述</Label>
                        <Textarea
                            id="description"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="描述本篇章的主要剧情发展..."
                            className="min-h-[400px] font-mono text-sm leading-relaxed"
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        取消
                    </Button>
                    <Button onClick={handleSave}>保存更改</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
