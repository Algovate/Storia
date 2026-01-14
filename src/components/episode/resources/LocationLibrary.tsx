"use client";

import { useState } from "react";
import type { EpisodeLocation } from "@/types/episode";
import { Button } from "@/components/ui/Button";
import { Plus, MapPin } from "lucide-react";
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
import { useToast } from "@/components/ui";
import { ImageUploadInput } from "@/components/common/ImageUploadInput";
import { LocationCard } from "./LocationCard";

interface LocationLibraryProps {
    locations: EpisodeLocation[];
    onAddLocation: (name: string, description: string, imageUrl?: string, seriesLocationId?: string, imageFile?: File) => Promise<void>;
    onUpdateLocation: (id: string, updates: Partial<EpisodeLocation>) => Promise<void>;
    onRefresh?: () => void | Promise<void>;
    isLoading?: boolean;
    onSelect?: (location: EpisodeLocation) => void;
    selectedId?: string;
    episodeId?: string;
}

export function LocationLibrary({
    locations,
    onAddLocation,
    onUpdateLocation,
    onRefresh,
    isLoading,
    onSelect,
    selectedId,
    episodeId
}: LocationLibraryProps) {
    const toast = useToast();
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [newName, setNewName] = useState("");
    const [newDescription, setNewDescription] = useState("");
    const [newImageUrl, setNewImageUrl] = useState("");
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const handleAddSubmit = async () => {
        if (!newName.trim()) return;
        setIsSubmitting(true);
        try {
            await onAddLocation(
                newName,
                newDescription || "",
                selectedFile ? undefined : (newImageUrl || undefined),
                undefined,
                selectedFile || undefined
            );
            setIsAddDialogOpen(false);
            setNewName("");
            setNewDescription("");
            setNewImageUrl("");
            setSelectedFile(null);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleGenerateImage = async (locationId: string) => {
        toast.info("地点图片生成功能即将推出");
        // 占位，待后端 API 实现
    };

    const handleConfirm = async (locationId: string) => {
        try {
            await onUpdateLocation(locationId, { isConfirmed: true });
            toast.success("已确认地点图片");
        } catch (error) {
            toast.error("确认失败，请重试");
        }
    };

    const confirmedCount = locations.filter(loc => loc.isConfirmed).length;
    const allConfirmed = locations.length > 0 && locations.every(loc => loc.isConfirmed);

    return (
        <div className="flex flex-col h-full space-y-4">
            {/* Header / Explanation */}
            <div className="flex justify-between items-start bg-muted/20 p-3 rounded-lg border">
                <div className="space-y-1">
                    <h3 className="text-sm font-medium flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-primary" />
                        本集使用的地点 ({locations.length})
                    </h3>
                    <p className="text-xs text-muted-foreground">
                        这些是已分配给本集的地点实例。通常从系列库引入，也可以创建本集专用的临时地点。
                    </p>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsAddDialogOpen(true)}
                    className="text-xs h-7"
                >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    创建临时地点
                </Button>
            </div>

            {locations.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground rounded-lg border-2 border-dashed bg-muted/5 m-1">
                    <MapPin className="w-8 h-8 mb-2 opacity-30" />
                    <p className="text-sm">本集尚未关联任何地点</p>
                    <p className="text-xs opacity-60 mt-1">请从上方"系列资源库"引入</p>
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto pb-4 custom-scrollbar space-y-3">
                    {/* Progress bar */}
                    {locations.length > 0 && !allConfirmed && (
                        <div className="h-0.5 w-full bg-muted overflow-hidden rounded-full">
                            <div
                                className="h-full bg-primary/50 transition-all duration-700 ease-out"
                                style={{ width: `${(confirmedCount / locations.length) * 100}%` }}
                            />
                        </div>
                    )}

                    {/* Location Cards */}
                    {locations.map((location) => (
                        <div
                            key={location.id}
                            onClick={() => onSelect?.(location)}
                            className={cn("transition-all rounded-lg", selectedId === location.id ? "ring-2 ring-primary ring-offset-2" : "")}
                        >
                            <LocationCard
                                location={location}
                                isExpanded={expandedId === location.id}
                                onToggleExpand={() => setExpandedId(expandedId === location.id ? null : location.id)}
                                onGenerate={() => handleGenerateImage(location.id)}
                                onConfirm={() => handleConfirm(location.id)}
                                onEdit={() => {
                                    // 触发选择并展开 Inspector
                                    onSelect?.(location);
                                    setExpandedId(location.id);
                                }}
                                episodeId={episodeId}
                            />
                        </div>
                    ))}
                </div>
            )}

            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>新建本集专用地点</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>名称 *</Label>
                            <Input
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                placeholder="例如：路边摊（仅本集使用）"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>描述</Label>
                            <Textarea
                                value={newDescription}
                                onChange={(e) => setNewDescription(e.target.value)}
                                placeholder="场景的视觉描述..."
                                rows={3}
                            />
                        </div>
                        <div>
                            <ImageUploadInput
                                imageUrl={newImageUrl}
                                onImageUrlChange={setNewImageUrl}
                                onFileSelect={setSelectedFile}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => {
                            setIsAddDialogOpen(false);
                            setNewName("");
                            setNewDescription("");
                            setNewImageUrl("");
                            setSelectedFile(null);
                        }}>
                            取消
                        </Button>
                        <Button onClick={handleAddSubmit} disabled={!newName.trim() || isSubmitting}>
                            创建
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
