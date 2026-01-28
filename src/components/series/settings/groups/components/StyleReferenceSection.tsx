"use client";

import { useState, useEffect } from "react";
import { useToast } from "@/components/ui";
import { StyleReferenceUploader, type StyleReferenceImage } from "@/components/shared/StyleReferenceUploader";
import type { SeriesFormState } from "@/types/series";

interface StyleReferenceSectionProps {
    seriesId: string;
    formState: SeriesFormState;
    updateField: <K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) => void;
    onRefreshSeries?: () => Promise<void>;
}

export function StyleReferenceSection({ seriesId, formState, updateField, onRefreshSeries }: StyleReferenceSectionProps) {
    const toast = useToast();
    const [styleReferenceImages, setStyleReferenceImages] = useState<StyleReferenceImage[]>([]);
    const [isLoadingImages, setIsLoadingImages] = useState(true);
    const [isUploading, setIsUploading] = useState(false);

    // Load style reference images
    useEffect(() => {
        let mounted = true;
        const loadImages = async () => {
            try {
                const res = await fetch(`/api/series/${seriesId}/style-reference/image`);
                if (!res.ok) throw new Error("Failed to load images");
                const data = await res.json();
                if (mounted) {
                    setStyleReferenceImages(data.images || []);
                }
            } catch (err) {
                console.error("Failed to load style reference images:", err);
            } finally {
                if (mounted) setIsLoadingImages(false);
            }
        };
        loadImages();
        return () => { mounted = false; };
    }, [seriesId]);

    return (
        <div className="space-y-2">
            <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold">风格参考图</h3>
                <p className="text-[10px] text-muted-foreground">上传参考图用于统一生成风格</p>
            </div>

            <StyleReferenceUploader
                images={styleReferenceImages}
                isLoading={isLoadingImages}
                isUploading={isUploading}
                onUpload={async (file) => {
                    if (!file.type.startsWith("image/")) {
                        toast.error("请选择图片文件");
                        return;
                    }
                    const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
                    if (file.size > MAX_FILE_SIZE) {
                        toast.error("文件大小超过限制（最大 50 兆）");
                        return;
                    }

                    setIsUploading(true);
                    try {
                        const formDataToUpload = new FormData();
                        formDataToUpload.append("file", file);

                        const res = await fetch(`/api/series/${seriesId}/style-reference/image`, {
                            method: "POST",
                            body: formDataToUpload,
                        });

                        if (!res.ok) {
                            const data = await res.json();
                            throw new Error(data.error || "上传失败");
                        }

                        const result = await res.json();
                        setStyleReferenceImages(result.images || []);
                        toast.success("风格参考图上传成功");

                        if (result.images && result.images.length > 0 && formState.stylePreset && formState.stylePreset !== "use_reference") {
                            updateField("stylePreset", null);
                            toast.info("已自动清除风格预设");
                        }
                        onRefreshSeries?.();
                    } catch (err) {
                        toast.error("上传失败");
                    } finally {
                        setIsUploading(false);
                    }
                }}
                onDelete={async (index) => {
                    if (!confirm("确定要删除这张风格参考图吗？")) return;
                    try {
                        const image = styleReferenceImages[index];
                        const res = await fetch(`/api/series/${seriesId}/style-reference/image?imageUrl=${encodeURIComponent(image.imageUrl)}`, {
                            method: "DELETE",
                        });
                        if (!res.ok) throw new Error("删除失败");
                        const result = await res.json();
                        setStyleReferenceImages(result.images || []);
                        toast.success("风格参考图已删除");
                        onRefreshSeries?.();
                    } catch (err) {
                        toast.error("删除失败");
                    }
                }}
            />
        </div>
    );
}
