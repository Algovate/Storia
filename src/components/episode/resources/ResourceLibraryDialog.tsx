"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import { Upload, Image as ImageIcon, Loader2, X } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { LocationLibrary } from "./LocationLibrary";
import { SeriesLocationLibrary } from "./SeriesLocationLibrary";
import type { EpisodeLocation, SeriesLocation } from "@prisma/client";
import { CharacterGrid } from "../CharacterGrid";
import type { useCharacters } from "@/hooks/useCharacters";
import { useSeriesLocations } from "@/hooks/useSeriesLocations";
import { useToast } from "@/components/ui";
import { ResourceSidebar, ResourceCategory } from "./ResourceSidebar";
import { ResourceInspector, InspectableItem } from "./ResourceInspector";

interface ResourceLibraryDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    episodeId: string;
    seriesId: string | null;
    locations: EpisodeLocation[];
    characters: ReturnType<typeof useCharacters>;
    onAddLocation: (name: string, description: string, seriesLocationId?: string) => Promise<void>;
    onUpdateLocation: (id: string, updates: Partial<EpisodeLocation>) => Promise<void>;
    title?: string;
}

export function ResourceLibraryDialog({
    isOpen,
    onOpenChange,
    locations,
    characters,
    seriesId,
    episodeId,
    onAddLocation,
    onUpdateLocation,
    title = "资源库"
}: ResourceLibraryDialogProps) {
    const { seriesLocations, isLoading: isSeriesLoading, refresh: refreshSeries } = useSeriesLocations({ seriesId });
    const toast = useToast();

    // State
    const [selectedCategory, setSelectedCategory] = useState<ResourceCategory>("series-locations");
    const [selectedItem, setSelectedItem] = useState<InspectableItem | null>(null);
    const [editingLocation, setEditingLocation] = useState<EpisodeLocation | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Edit Form State
    const [editName, setEditName] = useState("");
    const [editDesc, setEditDesc] = useState("");
    const [editSetting, setEditSetting] = useState("");
    const [editImageUrl, setEditImageUrl] = useState("");
    const [isUploadingImage, setIsUploadingImage] = useState(false);
    const [isDeletingImage, setIsDeletingImage] = useState(false);
    const [isPromoting, setIsPromoting] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleUseSeriesLocation = async (seriesLoc: SeriesLocation) => {
        try {
            await onAddLocation(seriesLoc.name, seriesLoc.description || "", seriesLoc.id);
            toast.success(`已引入地点「${seriesLoc.name}」`);
            // Switch to local view to show it? Or just stay.
        } catch (error) {
            // Error managed by onAddLocation
        }
    };

    const handleUseItem = (item: InspectableItem) => {
        if (item.type === "series-location") {
            handleUseSeriesLocation(item as SeriesLocation);
        }
        // Future: Handle Series Character -> Episode Character promotion here
    };

    const handleEdit = (item: InspectableItem) => {
        if (item.type === "episode-location") {
            const loc = item as EpisodeLocation;
            setEditingLocation(loc);
            setEditName(loc.name);
            setEditDesc(loc.description || "");
            setEditSetting(loc.setting || "");
            setEditImageUrl(loc.imageUrl || "");
        } else {
            console.log("Edit not implemented for type:", item.type);
            toast.info("此类型资源暂不支持编辑");
        }
    };

    const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file || !editingLocation) return;

        if (!file.type.startsWith("image/")) {
            toast.error("请选择图片文件");
            return;
        }

        setIsUploadingImage(true);
        try {
            const formData = new FormData();
            formData.append("file", file);

            const res = await fetch(`/api/episodes/${episodeId}/locations/${editingLocation.id}/image`, {
                method: "POST",
                body: formData,
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "上传失败");
            }

            const result = await res.json();
            setEditImageUrl(result.imageUrl || "");

            // Update selected item if it's the one being edited
            if (selectedItem?.id === editingLocation.id) {
                setSelectedItem((prev: InspectableItem | null) => prev ? {
                    ...prev,
                    imageUrl: result.imageUrl,
                    thumbnailUrl: result.thumbnailUrl,
                } as InspectableItem : null);
            }

            // Update location in parent component
            await onUpdateLocation(editingLocation.id, {
                imageUrl: result.imageUrl,
                thumbnailUrl: result.thumbnailUrl,
            });

            toast.success("图片上传成功");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "上传失败");
        } finally {
            setIsUploadingImage(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const handleImageUrlChange = async (imageUrl: string) => {
        if (!editingLocation) return;

        setEditImageUrl(imageUrl);

        // If URL is empty, it means user is clearing it, but we don't auto-delete
        // User needs to explicitly click delete button
        if (!imageUrl.trim()) {
            return;
        }

        // Auto-save URL if it's different from current
        if (imageUrl !== editingLocation.imageUrl) {
            try {
                const res = await fetch(`/api/episodes/${episodeId}/locations/${editingLocation.id}/image`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ imageUrl }),
                });

                if (!res.ok) {
                    const data = await res.json();
                    throw new Error(data.error || "更新失败");
                }

                const result = await res.json();

                // Update selected item
                if (selectedItem?.id === editingLocation.id) {
                    setSelectedItem((prev: InspectableItem | null) => prev ? {
                        ...prev,
                        imageUrl: result.imageUrl,
                    } as InspectableItem : null);
                }

                // Update location in parent component
                await onUpdateLocation(editingLocation.id, {
                    imageUrl: result.imageUrl,
                    thumbnailUrl: result.thumbnailUrl,
                });
            } catch (err) {
                toast.error(err instanceof Error ? err.message : "更新失败");
                // Revert on error
                setEditImageUrl(editingLocation.imageUrl || "");
            }
        }
    };

    const handleDeleteImage = async () => {
        if (!editingLocation || !editingLocation.imageUrl) return;

        if (!confirm("确定要删除这张图片吗？")) return;

        setIsDeletingImage(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/locations/${editingLocation.id}/image`, {
                method: "DELETE",
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "删除失败");
            }

            setEditImageUrl("");

            // Update selected item
            if (selectedItem?.id === editingLocation.id) {
                setSelectedItem((prev: InspectableItem | null) => prev ? {
                    ...prev,
                    imageUrl: null,
                    thumbnailUrl: null,
                } as InspectableItem : null);
            }

            // Update location in parent component
            await onUpdateLocation(editingLocation.id, {
                imageUrl: null,
                thumbnailUrl: null,
            });

            toast.success("图片已删除");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "删除失败");
        } finally {
            setIsDeletingImage(false);
        }
    };

    const handleUpdateSubmit = async () => {
        if (!editingLocation || !editName.trim()) return;
        setIsSubmitting(true);
        try {
            await onUpdateLocation(editingLocation.id, {
                name: editName,
                description: editDesc,
                setting: editSetting,
            });
            setEditingLocation(null);

            // Also update selected item if it's the one being edited
            if (selectedItem?.id === editingLocation.id) {
                setSelectedItem((prev: InspectableItem | null) => prev ? {
                    ...prev,
                    name: editName,
                    description: editDesc,
                    setting: editSetting
                } as InspectableItem : null);
            }

            toast.success("地点更新成功");
        } catch (error) {
            toast.error("更新失败，请重试");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handlePromoteEpisodeLocation = async (item: InspectableItem) => {
        if (item.type !== "episode-location" || !seriesId) return;

        const episodeLocation = item as EpisodeLocation;
        
        // Check if already linked
        if (episodeLocation.seriesLocationId) {
            toast.error("该地点已关联到系列地点，无需提升");
            return;
        }

        // Double check with user for confirmation
        if (!confirm(`确定要将地点「${episodeLocation.name}」提升到系列级别吗？`)) {
            return;
        }

        setIsPromoting(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/locations/promote-episode-location`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ episodeLocationId: episodeLocation.id }),
            });

            if (!res.ok) {
                const data = await res.json();
                const errorMessage = data.error || data.message || "提升失败";
                throw new Error(errorMessage);
            }

            const result = await res.json();

            // Update the episode location via parent component to refresh the list
            await onUpdateLocation(episodeLocation.id, {
                seriesLocationId: result.seriesLocation.id,
            });

            // Update selected item to reflect the new association
            if (selectedItem?.id === episodeLocation.id) {
                setSelectedItem((prev: InspectableItem | null) => prev ? {
                    ...prev,
                    seriesLocationId: result.seriesLocation.id,
                } as InspectableItem : null);
            }

            // Refresh series locations list
            await refreshSeries();

            toast.success(`地点「${episodeLocation.name}」已提升到系列`);
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "提升失败";
            toast.error(errorMessage);
            console.error("Failed to promote episode location:", err);
        } finally {
            setIsPromoting(false);
        }
    };

    // Prepare content for each view
    // We wrap item selection logic here to adapt the specific component callbacks to our generic inspector
    const renderContent = () => {
        switch (selectedCategory) {
            case "series-locations":
                return (
                    <SeriesLocationLibrary
                        seriesLocations={seriesLocations}
                        episodeLocations={locations}
                        onUseLocation={handleUseSeriesLocation}
                        isLoading={isSeriesLoading}
                        // In a real refactor we would pass onSelect here. 
                        // For now we might need to click the card vs the action button.
                        // Assuming we'll click the card body for selection.
                        onSelect={(loc) => setSelectedItem({ ...loc, type: "series-location" })}
                        selectedId={selectedItem?.id}
                    />
                );
            case "episode-locations":
                return (
                    <LocationLibrary
                        locations={locations}
                        onAddLocation={onAddLocation}
                        onUpdateLocation={onUpdateLocation}
                        onSelect={(loc) => setSelectedItem({ ...loc, type: "episode-location" })}
                        selectedId={selectedItem?.id}
                    />
                );
            case "series-characters":
                // Placeholder for Series Characters if we had a dedicated component
                return (
                    <div className="p-8 text-center text-muted-foreground">
                        <p>系列角色库功能开发中...</p>
                        <p className="text-xs mt-2">（此处将展示可复用的系列角色母模）</p>
                    </div>
                );
            case "episode-characters":
                // We need to verify if CharacterGrid supports onSelect or refactor it
                // For now, let's wrap it lightly
                return (
                    <div className="p-6 h-full overflow-y-auto">
                        <CharacterGrid
                            characters={characters.characters}
                            generatingId={characters.generatingRef}
                            isBatchGenerating={characters.isBatchGenerating}
                            onGenerate={characters.handleGenerateReference}
                            onConfirm={characters.handleConfirmReference}
                            onBatchGenerate={characters.handleBatchGenerate}
                            onBatchConfirm={characters.handleBatchConfirm}
                            onCharacterUpdate={characters.handleCharacterUpdate}
                            onRevertToConfirmed={characters.handleRevertToConfirmed}
                            onAddCharacter={() => characters.handleAddCharacter()}
                            onSelect={(char) => setSelectedItem({ ...char, type: "episode-character" })}
                            selectedId={selectedItem?.id}
                        />
                    </div>
                );
            default:
                return null;
        }
    };

    return (

        <Dialog
            open={isOpen}
            onOpenChange={onOpenChange}
            className="max-w-7xl w-[95vw] h-[90vh] flex flex-row p-0 gap-0 overflow-hidden border-none sm:rounded-xl"
        >
            {/* 1. Navigation Sidebar */}
            <ResourceSidebar
                selectedCategory={selectedCategory}
                onSelectCategory={(cat) => {
                    setSelectedCategory(cat);
                    setSelectedItem(null); // Clear selection on category switch
                }}
            />

            {/* 2. Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 bg-background/50 relative">
                {/* Optional Breadcrumb/Header here if needed */}
                <div className="flex-1 overflow-hidden relative">
                    {renderContent()}
                </div>
            </div>

            {/* 3. Inspector Panel */}
            <ResourceInspector
                item={selectedItem}
                seriesId={seriesId}
                onUse={handleUseItem}
                onEdit={handleEdit}
                onDelete={async (item) => {
                    // TODO: Confirm and delete
                    console.log("Delete requested for", item.id);
                }}
                onPromote={handlePromoteEpisodeLocation}
                isPromoting={isPromoting}
            />

            {/* Edit Location Dialog */}
            <Dialog open={!!editingLocation} onOpenChange={(open) => !open && setEditingLocation(null)}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <div className="space-y-4 py-4">
                        <h3 className="text-lg font-medium">编辑地点</h3>

                        {/* Image Upload Section */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium">参考图片</label>
                            <div className="space-y-3">
                                {/* Image Preview */}
                                <div className="relative aspect-video w-full rounded-lg border-2 border-dashed border-muted-foreground/20 bg-muted/10 overflow-hidden">
                                    {editImageUrl ? (
                                        <>
                                            <Image
                                                src={editImageUrl}
                                                alt={editName || "Location preview"}
                                                fill
                                                className="object-cover transition-opacity duration-300"
                                                sizes="(max-width: 768px) 100vw, 50vw"
                                                unoptimized
                                            />
                                            {editingLocation?.imageUrl && (
                                                <div className="absolute top-2 right-2">
                                                    <Button
                                                        size="icon"
                                                        variant="destructive"
                                                        className="h-8 w-8"
                                                        onClick={handleDeleteImage}
                                                        disabled={isDeletingImage}
                                                        title="删除图片"
                                                    >
                                                        {isDeletingImage ? (
                                                            <Loader2 className="h-4 w-4 animate-spin" />
                                                        ) : (
                                                            <X className="h-4 w-4" />
                                                        )}
                                                    </Button>
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground/50 gap-3">
                                            <ImageIcon className="h-12 w-12 opacity-50" />
                                            <span className="text-xs font-medium">暂无图片</span>
                                        </div>
                                    )}
                                </div>

                                {/* Upload Controls */}
                                <div className="flex gap-2">
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageUpload}
                                        className="hidden"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isUploadingImage || !editingLocation}
                                        className="flex-1"
                                    >
                                        {isUploadingImage ? (
                                            <>
                                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                上传中...
                                            </>
                                        ) : (
                                            <>
                                                <Upload className="h-4 w-4 mr-2" />
                                                上传本地图片
                                            </>
                                        )}
                                    </Button>
                                </div>

                                {/* URL Input */}
                                <div className="space-y-1">
                                    <label className="text-xs text-muted-foreground">或输入图片 URL</label>
                                    <Input
                                        value={editImageUrl}
                                        onChange={(e) => handleImageUrlChange(e.target.value)}
                                        placeholder="https://example.com/image.png"
                                        className="h-9 text-sm font-mono"
                                        disabled={isUploadingImage || isDeletingImage}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium">名称</label>
                            <Input
                                value={editName}
                                onChange={e => setEditName(e.target.value)}
                                placeholder="地点名称"
                                className="h-9"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Setting (地点设置)</label>
                            <Input
                                value={editSetting}
                                onChange={e => setEditSetting(e.target.value)}
                                placeholder="例如：昏暗的地下室，由火把照亮"
                                className="h-9"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium">描述</label>
                            <textarea
                                className="flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                                value={editDesc}
                                onChange={e => setEditDesc(e.target.value)}
                                placeholder="地点的视觉描述..."
                            />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <Button
                                variant="outline"
                                onClick={() => setEditingLocation(null)}
                            >
                                取消
                            </Button>
                            <Button
                                onClick={handleUpdateSubmit}
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? "保存中..." : "保存"}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </Dialog>
    );

}
