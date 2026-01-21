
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
    const [editImageUrl, setEditImageUrl] = useState("");
    const [editChar, setEditChar] = useState<Character | null>(null);

    // UI State
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isUploadingImage, setIsUploadingImage] = useState(false);
    const [isDeletingImage, setIsDeletingImage] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [generationType, setGenerationType] = useState<"single" | "sheet">("single");

    const fileInputRef = useRef<HTMLInputElement>(null);

    // Initial Data Population
    useEffect(() => {
        if (editingResource && isOpen) {
            if (editingResource.type === "episode-character") {
                const char = editingResource as Character;
                setEditChar(char);
                // Character image handling matches generic logic or specific hook?
                // Using existing logic: find confirmed or first image
                const displayImage = char.referenceImages?.find(img => img.isConfirmed) || char.referenceImages?.[0];
                setEditImageUrl(displayImage?.imageUrl || "");
            } else {
                setEditName(editingResource.name);
                setEditDesc(editingResource.description || "");
                setEditImageUrl((editingResource as any).imageUrl || "");
            }
        }
    }, [editingResource, isOpen]);

    if (!editingResource) return null;

    const hasImageUrl = (item: InspectableItem | null) => {
        if (!item) return false;
        if (item.type === "episode-character") {
            const char = item as Character;
            return !!(char.referenceImages?.length && char.referenceImages.length > 0);
        }
        return !!(item as any).imageUrl;
    };

    // --- Actions ---

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !editingResource) return;

        setIsUploadingImage(true);
        const formData = new FormData();
        formData.append("file", file);

        try {
            let apiUrl = "";
            let method = "POST";

            if (editingResource.type === "episode-location") {
                apiUrl = `/api/episodes/${episodeId}/locations/${editingResource.id}/image`;
            } else if (editingResource.type === "episode-item") {
                apiUrl = `/api/episodes/${episodeId}/items/${editingResource.id}/image`;
            } else if (editingResource.type === "episode-character") {
                toast.error("暂不支持在此处上传角色图片");
                return;
            } else {
                toast.error("不支持的资源类型");
                return;
            }

            const res = await fetch(apiUrl, {
                method: method,
                body: formData,
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "上传失败");
            }

            const result = await res.json();

            // Update local state and notify parent
            setEditImageUrl(result.imageUrl);

            // Trigger parent update to refresh lists
            if (editingResource.type === "episode-location") {
                await onUpdateLocation(editingResource.id, {
                    imageUrl: result.imageUrl,
                    thumbnailUrl: result.thumbnailUrl,
                });
            } else if (editingResource.type === "episode-item" && onUpdateItem) {
                await onUpdateItem(editingResource.id, {
                    imageUrl: result.imageUrl,
                    thumbnailUrl: result.thumbnailUrl,
                });
            }

            if (onResourceUpdated) {
                onResourceUpdated({ ...editingResource, imageUrl: result.imageUrl } as InspectableItem);
            }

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
        setEditImageUrl(imageUrl);

        if (!imageUrl.trim()) return;
        const currentImageUrl = (editingResource as any).imageUrl;
        if (imageUrl !== currentImageUrl) {
            try {
                let apiUrl = "";
                if (editingResource.type === "episode-location") {
                    apiUrl = `/api/episodes/${episodeId}/locations/${editingResource.id}/image`;
                } else if (editingResource.type === "episode-item") {
                    apiUrl = `/api/episodes/${episodeId}/items/${editingResource.id}/image`;
                } else {
                    return; // Character not supported here
                }

                const res = await fetch(apiUrl, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ imageUrl }),
                });

                if (!res.ok) throw new Error("更新失败");
                const result = await res.json();

                if (onResourceUpdated) {
                    onResourceUpdated({ ...editingResource, imageUrl: result.imageUrl } as InspectableItem);
                }
                // Parent updates
                if (editingResource.type === "episode-location") {
                    await onUpdateLocation(editingResource.id, { imageUrl: result.imageUrl, thumbnailUrl: result.thumbnailUrl });
                } else if (editingResource.type === "episode-item" && onUpdateItem) {
                    await onUpdateItem(editingResource.id, { imageUrl: result.imageUrl, thumbnailUrl: result.thumbnailUrl });
                }

            } catch (err) {
                console.error(err);
                // Revert is complex without keeping prev state, skipping for now
            }
        }
    };

    const handleDeleteImage = async () => {
        if (!confirm("确定要删除这张图片吗？")) return;
        setIsDeletingImage(true);
        try {
            let apiUrl = "";
            if (editingResource.type === "episode-location") {
                apiUrl = `/api/episodes/${episodeId}/locations/${editingResource.id}/image`;
            } else if (editingResource.type === "episode-item") {
                apiUrl = `/api/episodes/${episodeId}/items/${editingResource.id}/image`;
            } else {
                return;
            }

            const res = await fetch(apiUrl, { method: "DELETE" });
            if (!res.ok) throw new Error("删除失败");

            setEditImageUrl("");
            if (onResourceUpdated) {
                onResourceUpdated({ ...editingResource, imageUrl: null } as any);
            }
            if (editingResource.type === "episode-location") {
                await onUpdateLocation(editingResource.id, { imageUrl: null, thumbnailUrl: null });
            } else if (editingResource.type === "episode-item" && onUpdateItem) {
                await onUpdateItem(editingResource.id, { imageUrl: null, thumbnailUrl: null });
            }
            toast.success("图片已删除");
        } catch (err) {
            toast.error("删除失败");
        } finally {
            setIsDeletingImage(false);
        }
    };

    const handleGenerateImage = async () => {
        if (editingResource.type !== "episode-item") {
            toast.error("暂不支持此类型生成");
            return;
        }
        setIsGenerating(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/items/${editingResource.id}/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ generationType })
            });
            if (!res.ok) throw new Error("提交失败");
            toast.success("生成任务已提交");
        } catch (err) {
            toast.error("生成失败");
        } finally {
            setIsGenerating(false);
        }
    };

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
                                        onChange={handleImageUpload}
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
                                </div>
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
                    )}

                    {/* Forms */}
                    {editingResource.type === "episode-character" && editChar ? (
                        <CharacterEditForm
                            character={editChar}
                            onChange={(updates) => setEditChar({ ...editChar, ...updates })}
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
