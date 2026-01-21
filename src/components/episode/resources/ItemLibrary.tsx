"use client";

import { useState } from "react";
import type { EpisodeItem } from "@/types/episode";
import { Button } from "@/components/ui/Button";
import { Plus, Package, Loader2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import { Badge } from "@/components/ui";
import { useToast } from "@/components/ui";
import { ImageUploadInput } from "@/components/common/ImageUploadInput";
import { ItemCard } from "./ItemCard";

interface ItemLibraryProps {
    items: EpisodeItem[];
    onAddItem: (name: string, description?: string, category?: string, imageUrl?: string, imageFile?: File) => Promise<EpisodeItem | void>;
    onUpdateItem: (id: string, updates: Partial<EpisodeItem>) => Promise<EpisodeItem | void>;
    onRefresh?: () => void | Promise<void>;
    isLoading?: boolean;
    onSelect?: (item: EpisodeItem) => void;
    selectedId?: string;
    episodeId?: string;
    onImageClick?: (item: EpisodeItem) => void;
}

const CATEGORY_OPTIONS = [
    { value: "weapon", label: "武器", icon: "⚔️" },
    { value: "prop", label: "道具", icon: "📦" },
    { value: "decoration", label: "装饰", icon: "✨" },
    { value: "tool", label: "工具", icon: "🔧" },
    { value: "creature", label: "生物", icon: "❤️" },
    { value: "other", label: "其他", icon: "🔨" },
];

export function ItemLibrary({
    items,
    onAddItem,
    onUpdateItem,
    onRefresh,
    isLoading,
    onSelect,
    selectedId,
    episodeId,
    onImageClick
}: ItemLibraryProps) {
    const toast = useToast();
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [newItemName, setNewItemName] = useState("");
    const [newItemDesc, setNewItemDesc] = useState("");
    const [newItemCategory, setNewItemCategory] = useState<string>("other");
    const [newItemImageUrl, setNewItemImageUrl] = useState("");
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [generatingId, setGeneratingId] = useState<string | null>(null);

    const handleAddSubmit = async () => {
        if (!newItemName.trim()) return;
        setIsSubmitting(true);
        try {
            await onAddItem(
                newItemName,
                newItemDesc || undefined,
                newItemCategory !== "other" ? newItemCategory : undefined,
                selectedFile ? undefined : (newItemImageUrl || undefined),
                selectedFile || undefined
            );
            setIsAddDialogOpen(false);
            setNewItemName("");
            setNewItemDesc("");
            setNewItemCategory("other");
            setNewItemImageUrl("");
            setSelectedFile(null);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleGenerateImage = async (itemId: string) => {
        if (!episodeId) return;

        setGeneratingId(itemId);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/items/${itemId}/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "生成请求失败");
            }

            toast.success("AI 生成任务已提交，请稍候...");

            // 启动轮询刷新，等待图片生成完成
            let pollCount = 0;
            const maxPolls = 60; // 最多轮询 60 次（约 2 分钟）
            const pollInterval = setInterval(async () => {
                pollCount++;
                if (pollCount > maxPolls) {
                    clearInterval(pollInterval);
                    setGeneratingId(null);
                    return;
                }

                // 刷新数据
                if (onRefresh) {
                    await onRefresh();
                }

                // 检查是否生成完成
                const updatedItem = items.find(item => item.id === itemId);
                if (updatedItem?.imageUrl) {
                    clearInterval(pollInterval);
                    setGeneratingId(null);
                    toast.success("物品图片生成完成！");
                }
            }, 2000); // 每 2 秒轮询一次
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "生成失败");
            setGeneratingId(null);
        }
    };

    const handleConfirm = async (itemId: string) => {
        try {
            await onUpdateItem(itemId, { isConfirmed: true });
            toast.success("已确认物品图片");
        } catch (error) {
            toast.error("确认失败，请重试");
        }
    };

    const confirmedCount = items.filter(item => item.isConfirmed).length;
    const allConfirmed = items.length > 0 && items.every(item => item.isConfirmed);

    return (
        <div className="flex flex-col h-full space-y-4">
            {/* Header / Explanation */}
            <div className="flex justify-between items-start bg-muted/20 p-3 rounded-lg border">
                <div className="space-y-1">
                    <h3 className="text-sm font-medium flex items-center gap-2">
                        <Package className="w-4 h-4 text-primary" />
                        本集使用的物品 ({items.length})
                    </h3>
                    <p className="text-xs text-muted-foreground">
                        这些是已分配给本集的物品实例。通常从系列库引入，也可以创建本集专用的临时物品。
                    </p>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsAddDialogOpen(true)}
                    className="text-xs h-7"
                >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    创建临时物品
                </Button>
            </div>

            {items.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground rounded-lg border-2 border-dashed bg-muted/5 m-1">
                    <Package className="w-8 h-8 mb-2 opacity-30" />
                    <p className="text-sm">本集尚未关联任何物品</p>
                    <p className="text-xs opacity-60 mt-1">请从上方&ldquo;系列资源库&rdquo;引入</p>
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto pb-4 custom-scrollbar space-y-3">
                    {/* Progress bar */}
                    {items.length > 0 && !allConfirmed && (
                        <div className="h-0.5 w-full bg-muted overflow-hidden rounded-full">
                            <div
                                className="h-full bg-primary/50 transition-all duration-700 ease-out"
                                style={{ width: `${(confirmedCount / items.length) * 100}%` }}
                            />
                        </div>
                    )}

                    {/* Item Cards */}
                    {items.map((item) => (
                        <div
                            key={item.id}
                            onClick={() => onSelect?.(item)}
                            className={cn("transition-all rounded-lg", selectedId === item.id ? "ring-2 ring-primary ring-offset-2" : "")}
                        >
                            <ItemCard
                                item={item}
                                isGenerating={generatingId === item.id}
                                isExpanded={expandedId === item.id}
                                onToggleExpand={() => setExpandedId(expandedId === item.id ? null : item.id)}
                                onGenerate={() => handleGenerateImage(item.id)}
                                onConfirm={() => handleConfirm(item.id)}
                                onEdit={() => {
                                    // 触发选择并展开 Inspector
                                    onSelect?.(item);
                                    setExpandedId(item.id);
                                }}
                                onImageClick={onImageClick ? () => onImageClick(item) : undefined}
                                episodeId={episodeId}
                            />
                        </div>
                    ))}
                </div>
            )}

            {/* Add Dialog */}
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>创建新物品</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div>
                            <Label htmlFor="item-name">物品名称 *</Label>
                            <Input
                                id="item-name"
                                value={newItemName}
                                onChange={(e) => setNewItemName(e.target.value)}
                                placeholder="例如：魔法剑、时光机器..."
                            />
                        </div>
                        <div>
                            <Label htmlFor="item-desc">物品描述</Label>
                            <Textarea
                                id="item-desc"
                                value={newItemDesc}
                                onChange={(e) => setNewItemDesc(e.target.value)}
                                placeholder="物品的外观、用途等..."
                                rows={3}
                            />
                        </div>
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <Label>物品类别</Label>
                                <Badge variant="secondary" className="h-5 px-2 text-[11px]">可选</Badge>
                            </div>
                            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                                {CATEGORY_OPTIONS.map((opt) => {
                                    const isSelected = newItemCategory === opt.value;
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => setNewItemCategory(opt.value)}
                                            className={cn(
                                                "flex flex-col items-center gap-1.5 p-2 rounded-lg border text-sm transition-all",
                                                isSelected
                                                    ? "ring-2 ring-primary border-primary bg-primary/10"
                                                    : "border-border hover:border-primary/50"
                                            )}
                                        >
                                            <span className={cn("text-xl", isSelected ? "scale-110" : "")}>{opt.icon}</span>
                                            <span className={cn("text-xs", isSelected ? "font-semibold" : "")}>
                                                {opt.label}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                    <div>
                        <ImageUploadInput
                            imageUrl={newItemImageUrl}
                            onImageUrlChange={setNewItemImageUrl}
                            onFileSelect={setSelectedFile}
                        />
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => {
                            setIsAddDialogOpen(false);
                            setNewItemName("");
                            setNewItemDesc("");
                            setNewItemCategory("other");
                            setNewItemImageUrl("");
                            setSelectedFile(null);
                        }}>
                            取消
                        </Button>
                        <Button onClick={handleAddSubmit} disabled={isSubmitting || !newItemName.trim()}>
                            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                            创建
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
