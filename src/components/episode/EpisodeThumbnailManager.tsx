"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Button, Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui";
import { useToast } from "@/components/ui";
import { Upload, Image as ImageIcon, X, Loader2 } from "lucide-react";
import type { Episode, Panel } from "@/types/episode";
import { cn } from "@/lib/infra/utils";

interface EpisodeThumbnailManagerProps {
    episodeId: string;
    episode: Episode | null;
    panels?: Panel[];
    onThumbnailUpdated?: () => void;
    readOnly?: boolean;
}

export function EpisodeThumbnailManager({
    episodeId,
    episode,
    panels = [],
    onThumbnailUpdated,
    readOnly = false,
}: EpisodeThumbnailManagerProps) {
    const router = useRouter();
    const [isUploading, setIsUploading] = useState(false);
    const [isSettingFromPanel, setIsSettingFromPanel] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const toast = useToast();

    function handleUpdate() {
        onThumbnailUpdated?.();
        // Refresh server component data to get updated thumbnail
        // This is necessary for server component pages like episode overview
        router.refresh();
    }

    const generatedPanels = panels.filter((p) => p.imageUrl && p.status === "APPROVED");

    async function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            toast.error("请选择图片文件");
            return;
        }

        setIsUploading(true);
        try {
            const formData = new FormData();
            formData.append("file", file);

            const res = await fetch(`/api/episodes/${episodeId}/thumbnail`, {
                method: "POST",
                body: formData,
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "上传失败");
            }

            toast.success("缩略图上传成功");
            handleUpdate();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "上传失败");
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    }

    async function handleSetFromPanel(panelId: string) {
        setIsSettingFromPanel(panelId);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/thumbnail`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "设置失败");
            }

            toast.success("已从漫画格设置缩略图");
            handleUpdate();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "设置失败");
        } finally {
            setIsSettingFromPanel(null);
        }
    }

    async function handleDelete() {
        if (!confirm("确定要删除缩略图吗？")) return;

        setIsDeleting(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/thumbnail`, {
                method: "DELETE",
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "删除失败");
            }

            toast.success("缩略图已删除");
            handleUpdate();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "删除失败");
        } finally {
            setIsDeleting(false);
        }
    }

    // Read-only mode: only display thumbnail
    if (readOnly) {
        return (
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-base">剧集缩略图</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                    {episode?.thumbnailUrl ? (
                        <div className="relative w-[120px] h-[90px] rounded-lg overflow-hidden border bg-muted">
                            <Image
                                src={episode.thumbnailUrl}
                                alt="剧集缩略图"
                                fill
                                className="object-cover"
                                sizes="120px"
                            />
                        </div>
                    ) : (
                        <div className="w-[120px] h-[90px] rounded-lg border bg-gradient-to-br from-primary/5 via-accent/5 to-primary/5 flex items-center justify-center">
                            <div className="text-center">
                                <ImageIcon className="h-6 w-6 text-muted-foreground mx-auto mb-1" />
                                <p className="text-xs text-muted-foreground">暂无缩略图</p>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader className="pb-3">
                <CardTitle className="text-base">剧集缩略图</CardTitle>
                <CardDescription className="text-xs">设置剧集在列表中的预览图</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
                {/* Current thumbnail preview and main actions */}
                <div className="flex items-start gap-4">
                    {/* Thumbnail preview - small size */}
                    {episode?.thumbnailUrl ? (
                        <div className="relative w-[120px] h-[90px] rounded-lg overflow-hidden border bg-muted flex-shrink-0">
                            <Image
                                src={episode.thumbnailUrl}
                                alt="剧集缩略图"
                                fill
                                className="object-cover"
                                sizes="120px"
                            />
                        </div>
                    ) : (
                        <div className="w-[120px] h-[90px] rounded-lg border bg-gradient-to-br from-primary/5 via-accent/5 to-primary/5 flex items-center justify-center flex-shrink-0">
                            <div className="text-center">
                                <ImageIcon className="h-6 w-6 text-muted-foreground mx-auto mb-1" />
                                <p className="text-xs text-muted-foreground">暂无缩略图</p>
                            </div>
                        </div>
                    )}

                    {/* Main actions - compact */}
                    <div className="flex-1 space-y-2 min-w-0">
                        {/* Upload button */}
                        <div>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleFileUpload}
                                className="hidden"
                            />
                            <Button
                                variant="outline"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={isUploading}
                                size="sm"
                                className="w-full"
                            >
                                {isUploading ? (
                                    <>
                                        <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                                        上传中...
                                    </>
                                ) : (
                                    <>
                                        <Upload className="mr-2 h-3 w-3" />
                                        {episode?.thumbnailUrl ? "替换" : "上传"}
                                    </>
                                )}
                            </Button>
                        </div>

                        {/* Delete button */}
                        {episode?.thumbnailUrl && (
                            <Button
                                variant="outline"
                                onClick={handleDelete}
                                disabled={isDeleting}
                                size="sm"
                                className="w-full text-destructive hover:text-destructive"
                            >
                                {isDeleting ? (
                                    <>
                                        <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                                        删除中...
                                    </>
                                ) : (
                                    <>
                                        <X className="mr-2 h-3 w-3" />
                                        删除
                                    </>
                                )}
                            </Button>
                        )}
                    </div>
                </div>

                {/* Set from panel */}
                {generatedPanels.length > 0 && (
                    <div>
                        <p className="text-xs text-muted-foreground mb-2">从漫画格选择：</p>
                        <div className="grid grid-cols-4 gap-1.5 max-h-32 overflow-y-auto">
                            {generatedPanels.slice(0, 12).map((panel) => (
                                <button
                                    key={panel.id}
                                    onClick={() => handleSetFromPanel(panel.id)}
                                    disabled={isSettingFromPanel === panel.id}
                                    className={cn(
                                        "relative aspect-square rounded border overflow-hidden group",
                                        "hover:ring-2 hover:ring-primary transition-all",
                                        isSettingFromPanel === panel.id && "ring-2 ring-primary"
                                    )}
                                >
                                    {panel.imageUrl && (
                                        <Image
                                            src={panel.imageUrl}
                                            alt={`Panel ${panel.order + 1}`}
                                            fill
                                            className="object-cover"
                                            sizes="80px"
                                        />
                                    )}
                                    {isSettingFromPanel === panel.id && (
                                        <div className="absolute inset-0 bg-primary/20 flex items-center justify-center z-10">
                                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                        </div>
                                    )}
                                    <div className="absolute bottom-0.5 right-0.5 bg-black/70 text-white text-[10px] px-1 py-0.5 rounded z-10">
                                        {panel.order + 1}
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

