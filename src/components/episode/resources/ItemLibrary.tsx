"use client";

import { useState, useRef } from "react";
import type { EpisodeItem } from "@/types/episode";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Plus, Package, Image as ImageIcon, Loader2, Sword, Wrench, Sparkles, Hammer, Heart, Upload, X } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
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
import { getItemCategoryLabel } from "@/lib/utils/itemCategories";
import { ImageUploadInput } from "@/components/common/ImageUploadInput";

interface ItemLibraryProps {
    items: EpisodeItem[];
    onAddItem: (name: string, description?: string, category?: string, imageUrl?: string, seriesItemId?: string, imageFile?: File) => Promise<EpisodeItem | void>;
    onUpdateItem: (id: string, updates: Partial<EpisodeItem>) => Promise<EpisodeItem | void>;
    isLoading?: boolean;
    onSelect?: (item: EpisodeItem) => void;
    selectedId?: string;
    episodeId?: string;
}

const CATEGORY_OPTIONS = [
    { value: "weapon", label: "武器", icon: Sword },
    { value: "prop", label: "道具", icon: Package },
    { value: "decoration", label: "装饰", icon: Sparkles },
    { value: "tool", label: "工具", icon: Wrench },
    { value: "creature", label: "生物", icon: Heart },
    { value: "other", label: "其他", icon: Hammer },
];

export function ItemLibrary({
    items,
    onAddItem,
    onUpdateItem,
    isLoading,
    onSelect,
    selectedId,
    episodeId
}: ItemLibraryProps) {
    const toast = useToast();
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [newItemName, setNewItemName] = useState("");
    const [newItemDesc, setNewItemDesc] = useState("");
    const [newItemCategory, setNewItemCategory] = useState<string>("other");
    const [newItemImageUrl, setNewItemImageUrl] = useState("");
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleAddSubmit = async () => {
        if (!newItemName.trim()) return;
        setIsSubmitting(true);
        try {
            await onAddItem(
                newItemName,
                newItemDesc || undefined,
                newItemCategory !== "other" ? newItemCategory : undefined,
                selectedFile ? undefined : (newItemImageUrl || undefined),
                undefined,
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
                    <p className="text-xs opacity-60 mt-1">请从上方"系列资源库"引入</p>
                </div>
            ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 overflow-y-auto pb-4 flex-1 content-start custom-scrollbar">
                    {items.map((item) => {
                        const isSelected = selectedId === item.id;
                        return (
                            <Card
                                key={item.id}
                                className={cn(
                                    "group relative border overflow-hidden hover:shadow-md transition-all cursor-pointer",
                                    isSelected ? "ring-2 ring-primary border-primary" : "border-border"
                                )}
                                onClick={() => onSelect?.(item)}
                            >
                                <div className="aspect-video bg-muted relative">
                                    {item.imageUrl ? (
                                        <Image
                                            src={item.imageUrl}
                                            alt={item.name}
                                            fill
                                            className="object-cover"
                                        />
                                    ) : (
                                        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30">
                                            <ImageIcon className="w-8 h-8" />
                                        </div>
                                    )}
                                </div>
                                <div className="p-3 space-y-1">
                                    <h4 className="font-medium text-sm line-clamp-1">{item.name}</h4>
                                    {item.category && (
                                        <span className="text-xs text-muted-foreground">{getItemCategoryLabel(item.category)}</span>
                                    )}
                                    {item.description && (
                                        <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                                    )}
                                </div>
                            </Card>
                        );
                    })}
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
                                    const Icon = opt.icon;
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
                                            <Icon className={cn("h-5 w-5", isSelected ? "text-primary" : "text-muted-foreground")} />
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
