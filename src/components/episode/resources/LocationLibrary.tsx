"use client";

import { useState } from "react";
import type { EpisodeLocation } from "@/types/episode";
import { Button } from "@/components/ui/Button";
import { Plus, MapPin } from "lucide-react";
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
import { useToast } from "@/components/ui";
import { ImageUploadInput } from "@/components/common/ImageUploadInput";
import { LocationCard } from "./LocationCard";
import { useAsyncTaskWaiter } from "@/hooks/useAsyncTaskWaiter";
import { DryRunDialog, type DryRunResult } from "@/components/common/DryRunDialog";

interface LocationLibraryProps {
    locations: EpisodeLocation[];
    onAddLocation: (name: string, description: string, imageUrl?: string, seriesLocationId?: string, imageFile?: File) => Promise<EpisodeLocation>;
    onUpdateLocation: (id: string, updates: Partial<EpisodeLocation>) => Promise<EpisodeLocation>;
    onRefresh?: () => void | Promise<void>;
    isLoading?: boolean;
    onSelect?: (location: EpisodeLocation) => void;
    selectedId?: string;
    episodeId?: string;
    onImageClick?: (location: EpisodeLocation) => void;
    onEditLocation?: (location: EpisodeLocation) => void;
}

export function LocationLibrary({
    locations,
    onAddLocation,
    onUpdateLocation,
    onRefresh,
    isLoading,
    onSelect,
    selectedId,
    episodeId,
    onImageClick,
    onEditLocation
}: LocationLibraryProps) {
    const toast = useToast();
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [newName, setNewName] = useState("");
    const [newDescription, setNewDescription] = useState("");
    const [newImageUrl, setNewImageUrl] = useState("");
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [generatingLocationIds, setGeneratingLocationIds] = useState<Set<string>>(new Set());
    const [isDryRunOpen, setIsDryRunOpen] = useState(false);
    const [isDryRunLoading, setIsDryRunLoading] = useState(false);
    const [dryRunData, setDryRunData] = useState<DryRunResult | null>(null);
    const [dryRunLocationId, setDryRunLocationId] = useState<string | null>(null);

    // Hook to wait for async task completion
    const { waitForTask } = useAsyncTaskWaiter({
        episodeId: episodeId || "",
        resolveResult: (payload) => payload.resultUrl,
        timeoutMs: 180000, // 3 minutes
        enabled: !!episodeId,
    });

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
        if (!episodeId) {
            toast.error("无法生成图片：缺少剧集ID");
            return;
        }

        const location = locations.find(loc => loc.id === locationId);
        if (!location) {
            toast.error("地点不存在");
            return;
        }

        // Mark as generating
        setGeneratingLocationIds(prev => new Set(prev).add(locationId));

        try {
            // Call the generate API
            const res = await fetch(`/api/episodes/${episodeId}/locations/${locationId}/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    locationName: location.name,
                    description: location.description,
                    setting: location.setting,
                    mood: location.mood,
                }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "生成任务创建失败");
            }

            const data = await res.json();
            const taskId = data.taskId;

            toast.success("地点图片生成任务已启动");

            // Wait for task completion via WebSocket
            try {
                await waitForTask(taskId);
                toast.success(`地点「${location.name}」的图片已生成`);

                // Refresh locations to show new image
                if (onRefresh) {
                    await onRefresh();
                }
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "生成失败";
                toast.error(errorMessage);
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "启动生成任务失败";
            toast.error(errorMessage);
        } finally {
            // Remove from generating set
            setGeneratingLocationIds(prev => {
                const next = new Set(prev);
                next.delete(locationId);
                return next;
            });
        }
    };

    const handleDryRun = async (locationId: string) => {
        if (!episodeId) {
            toast.error("无法预览：缺少剧集ID");
            return;
        }

        const location = locations.find(loc => loc.id === locationId);
        if (!location) {
            toast.error("地点不存在");
            return;
        }

        setIsDryRunOpen(true);
        setIsDryRunLoading(true);
        setDryRunLocationId(locationId);
        setDryRunData(null);

        try {
            const res = await fetch(`/api/episodes/${episodeId}/locations/${locationId}/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    locationName: location.name,
                    description: location.description,
                    setting: location.setting,
                    mood: location.mood,
                    dryRun: true,
                }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "预览失败");
            }

            const data = await res.json();
            setDryRunData(data);
        } catch (error) {
            console.error("Dry run error:", error);
            setDryRunData({ error: (error as Error).message });
            toast.error("预览失败: " + (error as Error).message);
        } finally {
            setIsDryRunLoading(false);
        }
    };

    const handleRealRun = async (dryRunDataResult: DryRunResult) => {
        if (!episodeId || !dryRunLocationId) return;

        const location = locations.find(loc => loc.id === dryRunLocationId);
        if (!location) return;

        setIsDryRunOpen(false);
        setGeneratingLocationIds(prev => new Set(prev).add(dryRunLocationId));

        try {
            // Call the generate API without dryRun flag
            const res = await fetch(`/api/episodes/${episodeId}/locations/${dryRunLocationId}/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    locationName: location.name,
                    description: location.description,
                    setting: location.setting,
                    mood: location.mood,
                }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "生成任务创建失败");
            }

            const data = await res.json();
            const taskId = data.taskId;

            toast.success("地点图片生成任务已启动");

            // Wait for task completion via WebSocket
            try {
                await waitForTask(taskId);
                toast.success(`地点「${location.name}」的图片已生成`);

                // Refresh locations to show new image
                if (onRefresh) {
                    await onRefresh();
                }
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "生成失败";
                toast.error(errorMessage);
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "启动生成任务失败";
            toast.error(errorMessage);
        } finally {
            setGeneratingLocationIds(prev => {
                const next = new Set(prev);
                next.delete(dryRunLocationId);
                return next;
            });
            setDryRunLocationId(null);
        }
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
                <div className="space-y-1 flex-1">
                    <h3 className="text-sm font-medium flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-primary" />
                        本集使用的地点 ({locations.length})
                    </h3>
                    <p className="text-xs text-muted-foreground">
                        这些是已分配给本集的地点实例。通常从系列库引入，也可以创建本集专用的临时地点。
                    </p>
                    {locations.length > 0 && (
                        <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground">
                            <span>
                                已确认: {confirmedCount}/{locations.length}
                            </span>
                            {allConfirmed && (
                                <span className="text-green-600 dark:text-green-400">✓ 全部确认</span>
                            )}
                        </div>
                    )}
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsAddDialogOpen(true)}
                    className="text-xs h-7 shrink-0"
                >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    创建临时地点
                </Button>
            </div>

            {locations.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground rounded-lg border-2 border-dashed bg-muted/5 m-1">
                    <MapPin className="w-8 h-8 mb-2 opacity-30" />
                    <p className="text-sm">本集尚未关联任何地点</p>
                    <p className="text-xs opacity-60 mt-1">请从上方&ldquo;系列资源库&rdquo;引入</p>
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
                                isGenerating={generatingLocationIds.has(location.id)}
                                onToggleExpand={() => setExpandedId(expandedId === location.id ? null : location.id)}
                                onGenerate={() => handleGenerateImage(location.id)}
                                onDryRun={() => handleDryRun(location.id)}
                                onConfirm={() => handleConfirm(location.id)}
                                onImageClick={onImageClick ? () => onImageClick(location) : undefined}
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

            {/* Dry Run Dialog */}
            <DryRunDialog
                open={isDryRunOpen}
                onOpenChange={setIsDryRunOpen}
                data={dryRunData}
                isLoading={isDryRunLoading}
                onRun={handleRealRun}
            />
        </div>
    );
}
