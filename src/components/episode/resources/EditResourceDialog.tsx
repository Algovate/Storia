
import { useState, useRef, useEffect } from "react";
import {
    Dialog, DialogContent, Button, Input, CompactSelect, useToast
} from "@/components/ui";
import { Upload, X, Loader2, ImageIcon } from "lucide-react";
import Image from "next/image";
import { CharacterEditForm } from "./CharacterEditForm";
import type {
    EpisodeLocation,
    EpisodeItem,
    Character,
    InspectableItem
} from "@/types/episode";
import type { useCharacters } from "@/hooks/useCharacters";
import { useResourceImage } from "@/hooks/resources/useResourceImage";

interface EditResourceDialogProps {
    isOpen: boolean;
    onClose: () => void;
    editingResource: InspectableItem | null;
    episodeId: string;
    seriesId?: string | null;
    onUpdateLocation: (id: string, updates: Partial<EpisodeLocation>) => Promise<any>;
    onUpdateItem?: (id: string, updates: Partial<EpisodeItem>) => Promise<any>;
    characters: ReturnType<typeof useCharacters>;
    // Callback to let parent know an update happened (for selectedItem refresh if needed)
    onResourceUpdated?: (item: InspectableItem) => void;
}

export function EditResourceDialog({
    isOpen,
    onClose,
    editingResource,
    episodeId,
    seriesId,
    onUpdateLocation,
    onUpdateItem,
    characters,
    onResourceUpdated
}: EditResourceDialogProps) {
    const toast = useToast();
    // Form State
    const [editName, setEditName] = useState("");
    const [editDesc, setEditDesc] = useState("");
    const [editChar, setEditChar] = useState<Character | null>(null);

    // Initial Data Population for form
    useEffect(() => {
        if (editingResource && isOpen) {
            if (editingResource.type === "episode-character") {
                const char = editingResource as Character;
                setEditChar(char);
            } else {
                setEditName(editingResource.name);
                setEditDesc(editingResource.description || "");
            }
        }
    }, [editingResource, isOpen]);

    // Image Hook
    const currentImageUrl = editingResource && (
        editingResource.type === "episode-character"
            ? ((editingResource as Character).referenceImages?.find(img => img.isConfirmed) || (editingResource as Character).referenceImages?.[0])?.imageUrl
            : (editingResource as any).imageUrl
    );

    const {
        imageUrl: editImageUrl,
        setImageUrl: setEditImageUrl,
        isUploading: isUploadingImage,
        isDeleting: isDeletingImage,
        isGenerating,
        generationType,
        setGenerationType,
        handleImageUpload: onImageUpload,
        handleDeleteImage,
        handleImageUrlChange: onImageUrlChange,
        handleGenerateImage
    } = useResourceImage({
        episodeId,
        resourceId: editingResource?.id || "",
        resourceType: editingResource?.type || "",
        initialImageUrl: currentImageUrl || "",
        onImageUpdated: (newUrl, thumbnailUrl) => {
            if (!editingResource) return;

            // Parent updates
            // Using IIFE to handle async in callback
            (async () => {
                if (editingResource.type === "episode-location") {
                    await onUpdateLocation(editingResource.id, {
                        imageUrl: newUrl,
                        thumbnailUrl: thumbnailUrl
                    });
                } else if (editingResource.type === "episode-item" && onUpdateItem) {
                    await onUpdateItem(editingResource.id, {
                        imageUrl: newUrl,
                        thumbnailUrl: thumbnailUrl
                    });
                }

                if (onResourceUpdated) {
                    onResourceUpdated({ ...editingResource, imageUrl: newUrl } as InspectableItem);
                }
            })();
        }
    });

    // Update internal image state when resource changes
    useEffect(() => {
        if (isOpen) {
            setEditImageUrl(currentImageUrl || "");
        }
    }, [currentImageUrl, isOpen, setEditImageUrl]);

    // Async task waiter (still needed for other async operations if any, or if useResourceImage uses it internally)
    // const { waitForTask } = useAsyncTaskWaiter({ episodeId }); // useResourceImage now handles its own task waiting

    // UI State
    const [isSubmitting, setIsSubmitting] = useState(false);
    // const [isUploadingImage, setIsUploadingImage] = useState(false); // Managed by hook
    // const [isDeletingImage, setIsDeletingImage] = useState(false); // Managed by hook
    // const [isGenerating, setIsGenerating] = useState(false); // Managed by hook
    // const [generationType, setGenerationType] = useState<"single" | "sheet">("single"); // Managed by hook

    const fileInputRef = useRef<HTMLInputElement>(null);

    if (!editingResource) return null;

    // --- Actions ---

    const handleImageUploadWrapper = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            onImageUpload(file);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    // const handleImageUrlChange = async (imageUrl: string) => { // Managed by hook
    //     setEditImageUrl(imageUrl);
    //
    //     if (!imageUrl.trim()) return;
    //     const currentImageUrl = (editingResource as any).imageUrl;
    //     if (imageUrl !== currentImageUrl) {
    //         try {
    //             let apiUrl = "";
    //             if (editingResource.type === "episode-location") {
    //                 apiUrl = `/api/episodes/${episodeId}/locations/${editingResource.id}/image`;
    //             } else if (editingResource.type === "episode-item") {
    //                 apiUrl = `/api/episodes/${episodeId}/items/${editingResource.id}/image`;
    //             } else {
    //                 return; // Character not supported here
    //             }
    //
    //             const res = await fetch(apiUrl, {
    //                 method: "PATCH",
    //                 headers: { "Content-Type": "application/json" },
    //                 body: JSON.stringify({ imageUrl }),
    //             });
    //
    //             if (!res.ok) throw new Error("更新失败");
    //             const result = await res.json();
    //
    //             if (onResourceUpdated) {
    //                 onResourceUpdated({ ...editingResource, imageUrl: result.imageUrl } as InspectableItem);
    //             }
    //             // Parent updates
    //             if (editingResource.type === "episode-location") {
    //                 await onUpdateLocation(editingResource.id, { imageUrl: result.imageUrl, thumbnailUrl: result.thumbnailUrl });
    //             } else if (editingResource.type === "episode-item" && onUpdateItem) {
    //                 await onUpdateItem(editingResource.id, { imageUrl: result.imageUrl, thumbnailUrl: result.thumbnailUrl });
    //             }
    //
    //         } catch (err) {
    //             console.error(err);
    //             // Revert is complex without keeping prev state, skipping for now
    //         }
    //     }
    // };

    // const handleDeleteImage = async () => { // Managed by hook
    //     if (!confirm("确定要删除这张图片吗？")) return;
    //     setIsDeletingImage(true);
    //     try {
    //         let apiUrl = "";
    //         if (editingResource.type === "episode-location") {
    //             apiUrl = `/api/episodes/${episodeId}/locations/${editingResource.id}/image`;
    //         } else if (editingResource.type === "episode-item") {
    //             apiUrl = `/api/episodes/${episodeId}/items/${editingResource.id}/image`;
    //         } else {
    //             return;
    //         }
    //
    //         const res = await fetch(apiUrl, { method: "DELETE" });
    //         if (!res.ok) throw new Error("删除失败");
    //
    //         setEditImageUrl("");
    //         if (onResourceUpdated) {
    //             onResourceUpdated({ ...editingResource, imageUrl: null } as any);
    //         }
    //         if (editingResource.type === "episode-location") {
    //             await onUpdateLocation(editingResource.id, { imageUrl: null, thumbnailUrl: null });
    //         } else if (editingResource.type === "episode-item" && onUpdateItem) {
    //             await onUpdateItem(editingResource.id, { imageUrl: null, thumbnailUrl: null });
    //         }
    //         toast.success("图片已删除");
    //     } catch (err) {
    //         toast.error("删除失败");
    //     } finally {
    //         setIsDeletingImage(false);
    //     }
    // };

    // const handleGenerateImage = async () => { // Managed by hook
    //     if (editingResource.type !== "episode-item" && editingResource.type !== "episode-location") {
    //         toast.error("暂不支持此类型生成");
    //         return;
    //     }
    //     setIsGenerating(true);
    //     try {
    //         const apiPath = editingResource.type === "episode-item"
    //             ? `/api/episodes/${episodeId}/items/${editingResource.id}/generate`
    //             : `/api/episodes/${episodeId}/locations/${editingResource.id}/generate`;
    //
    //         const body: any = {};
    //         if (editingResource.type === "episode-item") {
    //             body.generationType = generationType;
    //         }
    //
    //         const res = await fetch(apiPath, {
    //             method: "POST",
    //             headers: { "Content-Type": "application/json" },
    //             body: JSON.stringify(body)
    //         });
    //
    //         if (!res.ok) throw new Error("提交失败");
    //
    //         const data = await res.json();
    //
    //         if (data.taskId) {
    //             toast.info("正在生成图片，请稍候...");
    //             await waitForTask(data.taskId);
    //
    //             // Fetch updated resource to get the new image URL
    //             // We assume there are endpoints to get single resources.
    //             // If not, we might need another way, but usually there are.
    //             // Or we can rely on the task completion payload if strictly wired,
    //             // but fetching the fresh resource is safer for consistent state.
    //             const resourcePath = editingResource.type === "episode-item"
    //                 ? `/api/episodes/${episodeId}/items/${editingResource.id}`
    //                 : `/api/episodes/${episodeId}/locations/${editingResource.id}`;
    //
    //             const refreshRes = await fetch(resourcePath);
    //             if (refreshRes.ok) {
    //                 const freshData = await refreshRes.json();
    //
    //                 // The returned data structure depends on the API.
    //                 // Usually it returns the object directly or { data: object }.
    //                 // Let's inspect typical API implementation or try to be robust.
    //                 // Based on generate schemas, it seems standard.
    //                 // Let's assume the root or data property.
    //                 const freshItem = freshData.data || freshData;
    //
    //                 if (freshItem && freshItem.imageUrl) {
    //                     setEditImageUrl(freshItem.imageUrl);
    //
    //                     // Notify parents
    //                     if (editingResource.type === "episode-location") {
    //                         await onUpdateLocation(editingResource.id, {
    //                             imageUrl: freshItem.imageUrl,
    //                             thumbnailUrl: freshItem.thumbnailUrl
    //                         });
    //                     } else if (editingResource.type === "episode-item" && onUpdateItem) {
    //                         await onUpdateItem(editingResource.id, {
    //                             imageUrl: freshItem.imageUrl,
    //                             thumbnailUrl: freshItem.thumbnailUrl
    //                         });
    //                     }
    //
    //                     if (onResourceUpdated) {
    //                         onResourceUpdated({ ...editingResource, imageUrl: freshItem.imageUrl } as InspectableItem);
    //                     }
    //                     toast.success("图片生成成功");
    //                 } else {
    //                     // Task succeeded but maybe no image?
    //                     toast.success("生成完成，但在更新视图时未找到图片");
    //                 }
    //             } else {
    //                 toast.success("生成完成 (刷新失败)");
    //             }
    //
    //         } else {
    //             toast.success("生成任务已提交");
    //         }
    //
    //     } catch (err) {
    //         console.error(err);
    //         toast.error("生成失败");
    //     } finally {
    //         setIsGenerating(false);
    //     }
    // };

    const handleSubmit = async () => {
        setIsSubmitting(true);
        try {
            if (editingResource.type === "episode-location") {
                await onUpdateLocation(editingResource.id, {
                    name: editName,
                    description: editDesc,
                });
                if (onResourceUpdated) onResourceUpdated({ ...editingResource, name: editName, description: editDesc } as InspectableItem);
            } else if (editingResource.type === "episode-item" && onUpdateItem) {
                await onUpdateItem(editingResource.id, {
                    name: editName,
                    description: editDesc,
                });
                if (onResourceUpdated) onResourceUpdated({ ...editingResource, name: editName, description: editDesc } as InspectableItem);
            } else if (editingResource.type === "episode-character" && editChar) {
                if (characters.handleCharacterUpdate) {
                    // Exclude type if present in cast
                    const { type, ...updates } = editChar as any;
                    await characters.handleCharacterUpdate(editChar.id, updates);
                    if (onResourceUpdated) onResourceUpdated({ ...editingResource, ...editChar } as InspectableItem);
                }
            }
            toast.success("更新成功");
            onClose();
        } catch (error) {
            console.error(error);
            toast.error("更新失败");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className="space-y-4 py-4">
                    <h3 className="text-lg font-medium">编辑{editingResource.type === "episode-item" ? "物品" : editingResource.type === "episode-character" ? "角色" : "地点"}</h3>

                    {/* Image Section - Only for Items and Locations currently */}
                    {editingResource.type !== "episode-character" && (
                        <div className="space-y-2">
                            <label className="text-sm font-medium">参考图片</label>
                            <div className="space-y-3">
                                <div className="relative aspect-video w-full rounded-lg border-2 border-dashed border-muted-foreground/20 bg-muted/10 overflow-hidden">
                                    {editImageUrl ? (
                                        <>
                                            <Image
                                                src={editImageUrl}
                                                alt={"Preview"}
                                                fill
                                                className="object-cover transition-opacity duration-300"
                                                sizes="(max-width: 768px) 100vw, 50vw"
                                                unoptimized
                                            />
                                            <div className="absolute top-2 right-2">
                                                <Button
                                                    size="icon"
                                                    variant="destructive"
                                                    className="h-8 w-8"
                                                    onClick={handleDeleteImage}
                                                    disabled={isDeletingImage}
                                                    title="删除图片"
                                                >
                                                    {isDeletingImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
                                                </Button>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground/50 gap-3">
                                            <ImageIcon className="h-12 w-12 opacity-50" />
                                            <span className="text-xs font-medium">暂无图片</span>
                                        </div>
                                    )}
                                </div>

                                <div className="flex gap-2">
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageUploadWrapper}
                                        className="hidden"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isUploadingImage}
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

                                    {editingResource.type === "episode-item" && (
                                        <div className="flex gap-2 w-full">
                                            <div className="flex-1 min-w-[120px]">
                                                <CompactSelect
                                                    label="生成类型"
                                                    value={generationType}
                                                    onChange={(val) => setGenerationType(val as "single" | "sheet")}
                                                    options={[
                                                        { value: "single", label: "单图 (默认)" },
                                                        { value: "sheet", label: "三视图" }
                                                    ]}
                                                    disabled={isGenerating || isUploadingImage}
                                                />
                                            </div>
                                            <div className="flex items-end">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={handleGenerateImage}
                                                    disabled={isGenerating || isUploadingImage}
                                                    className="mb-[1px]"
                                                >
                                                    {isGenerating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : "AI 生成"}
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                    {/* Enable generation for locations too if needed, based on previous fix, it should be enabled for location if type matches */}
                                    {editingResource.type === "episode-location" && (
                                        <div className="flex items-end">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={handleGenerateImage}
                                                disabled={isGenerating || isUploadingImage}
                                            >
                                                {isGenerating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : "AI 生成"}
                                            </Button>
                                        </div>
                                    )}
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs text-muted-foreground">或输入图片 URL</label>
                                    <Input
                                        value={editImageUrl || ""}
                                        onChange={(e) => onImageUrlChange(e.target.value)}
                                        placeholder="https://example.com/image.png"
                                        className="h-9 text-sm font-mono"
                                        disabled={isUploadingImage || isDeletingImage}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Forms */}
                    {editingResource.type === "episode-character" && editChar ? (
                        <CharacterEditForm
                            character={editChar}
                            onChange={(updates) => setEditChar({ ...editChar, ...updates })}
                            episodeId={episodeId}
                        />
                    ) : (
                        <>
                            <div className="space-y-2">
                                <label className="text-sm font-medium">名称</label>
                                <Input
                                    value={editName}
                                    onChange={e => setEditName(e.target.value)}
                                    placeholder="名称"
                                    className="h-9"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium">描述</label>
                                <textarea
                                    className="flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                                    value={editDesc}
                                    onChange={e => setEditDesc(e.target.value)}
                                    placeholder="描述..."
                                />
                            </div>
                        </>
                    )}

                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="outline" onClick={onClose}>取消</Button>
                        <Button onClick={handleSubmit} disabled={isSubmitting}>{isSubmitting ? "保存中..." : "保存"}</Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
