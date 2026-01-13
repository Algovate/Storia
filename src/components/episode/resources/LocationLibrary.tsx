"use client";

import { useState, useRef } from "react";
import type { EpisodeLocation } from "@/types/episode";
import { Card } from "@/components/ui/Card"; // Ensure PascalCase import
import { Button } from "@/components/ui/Button";
import { Plus, MapPin, Image as ImageIcon, Loader2, Upload } from "lucide-react";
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
import { useToast } from "@/components/ui";
import { ImageUploadInput } from "@/components/common/ImageUploadInput";

interface LocationLibraryProps {
    locations: EpisodeLocation[];
    onAddLocation: (name: string, description: string, imageUrl?: string, seriesLocationId?: string, imageFile?: File) => Promise<void>;
    onUpdateLocation: (id: string, updates: Partial<EpisodeLocation>) => Promise<void>;
    isLoading?: boolean;
    onSelect?: (location: EpisodeLocation) => void;
    selectedId?: string;
    episodeId?: string;
}

export function LocationLibrary({
    locations,
    onAddLocation,
    onUpdateLocation,
    isLoading,
    onSelect,
    selectedId,
    episodeId
}: LocationLibraryProps) {
    const toast = useToast();
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [newLocationName, setNewLocationName] = useState("");
    const [newLocationDesc, setNewLocationDesc] = useState("");
    const [newLocationImageUrl, setNewLocationImageUrl] = useState("");
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleAddSubmit = async () => {
        if (!newLocationName.trim()) return;
        setIsSubmitting(true);
        try {
            await onAddLocation(
                newLocationName,
                newLocationDesc,
                selectedFile ? undefined : (newLocationImageUrl || undefined),
                undefined,
                selectedFile || undefined
            );
            setIsAddDialogOpen(false);
            setNewLocationName("");
            setNewLocationDesc("");
            setNewLocationImageUrl("");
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
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 overflow-y-auto pb-4 flex-1 content-start custom-scrollbar">
                    {locations.map((loc) => {
                        const isSelected = selectedId === loc.id;
                        return (
                            <Card
                                key={loc.id}
                                className={cn(
                                    "group relative border overflow-hidden hover:shadow-md transition-all cursor-pointer",
                                    isSelected ? "ring-2 ring-primary border-primary" : "border-border"
                                )}
                                onClick={() => onSelect?.(loc)}
                            >
                                <div className="aspect-video bg-muted relative">
                                    {loc.imageUrl ? (
                                        <Image
                                            src={loc.imageUrl}
                                            alt={loc.name}
                                            fill
                                            className="object-cover"
                                        />
                                    ) : (
                                        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30">
                                            <ImageIcon className="w-8 h-8" />
                                        </div>
                                    )}
                                </div>
                                <div className="p-3">
                                    <h4 className="font-medium truncate text-sm" title={loc.name}>{loc.name}</h4>
                                    <p className="text-xs text-muted-foreground truncate" title={loc.setting || ""}>
                                        {loc.setting || "未指定设置"}
                                    </p>
                                    {loc.description && (
                                        <p className="text-xs text-muted-foreground line-clamp-2 mt-1 opacity-70">
                                            {loc.description}
                                        </p>
                                    )}
                                </div>
                            </Card>
                        );
                    })}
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
                                value={newLocationName}
                                onChange={e => setNewLocationName(e.target.value)}
                                placeholder="例如：路边摊（仅本集使用）"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>描述</Label>
                            <Textarea
                                value={newLocationDesc}
                                onChange={e => setNewLocationDesc(e.target.value)}
                                placeholder="场景的视觉描述..."
                                rows={3}
                            />
                        </div>
                        <div>
                            <ImageUploadInput
                                imageUrl={newLocationImageUrl}
                                onImageUrlChange={setNewLocationImageUrl}
                                onFileSelect={setSelectedFile}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => {
                            setIsAddDialogOpen(false);
                            setNewLocationName("");
                            setNewLocationDesc("");
                            setNewLocationImageUrl("");
                            setSelectedFile(null);
                        }}>
                            取消
                        </Button>
                        <Button onClick={handleAddSubmit} disabled={!newLocationName.trim() || isSubmitting}>
                            {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            创建
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
