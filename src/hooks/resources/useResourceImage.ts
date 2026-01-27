
import { useState, useRef, useCallback } from "react";
// import { useToast } from "@/components/ui";
import { useAsyncTaskWaiter } from "@/hooks/useAsyncTaskWaiter";

interface UseResourceImageProps {
    episodeId: string;
    resourceId: string;
    resourceType: "episode-item" | "episode-location" | string;
    initialImageUrl?: string;
    onImageUpdated?: (newUrl: string | null, thumbnailUrl?: string | null) => void;
    toast?: {
        success: (message: string) => void;
        error: (message: string) => void;
        info: (message: string) => void;
    };
}

export function useResourceImage({
    episodeId,
    resourceId,
    resourceType,
    initialImageUrl = "",
    onImageUpdated,
    toast
}: UseResourceImageProps) {
    // const toast = useToast();
    const [imageUrl, setImageUrl] = useState(initialImageUrl);

    const [isUploading, setIsUploading] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);

    // For Items specifically, to track generation type
    const [generationType, setGenerationType] = useState<"single" | "sheet">("single");

    const { waitForTask } = useAsyncTaskWaiter({ episodeId });

    // Helper to get base API path based on type
    const getBaseApiPath = useCallback(() => {
        if (resourceType === "episode-location") {
            return `/api/episodes/${episodeId}/locations/${resourceId}`;
        } else if (resourceType === "episode-item") {
            return `/api/episodes/${episodeId}/items/${resourceId}`;
        }
        return null;
    }, [episodeId, resourceId, resourceType]);

    const handleImageUpload = async (file: File) => {
        const basePath = getBaseApiPath();
        if (!basePath) {
            toast?.error("不支持的资源类型");
            return;
        }

        setIsUploading(true);
        const formData = new FormData();
        formData.append("file", file);

        try {
            const res = await fetch(`${basePath}/image`, {
                method: "POST",
                body: formData,
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "上传失败");
            }

            const result = await res.json();
            setImageUrl(result.imageUrl);

            if (onImageUpdated) {
                onImageUpdated(result.imageUrl, result.thumbnailUrl);
            }

            toast?.success("图片上传成功");
        } catch (err) {
            toast?.error(err instanceof Error ? err.message : "上传失败");
        } finally {
            setIsUploading(false);
        }
    };

    const handleImageUrlChange = async (newUrl: string) => {
        setImageUrl(newUrl);

        if (!newUrl.trim()) return;

        // Only update backend if it's different from what (presumably) was there, 
        // but here we just send the PATCH. The component checks current vs new.
        // We will just execute the update.

        const basePath = getBaseApiPath();
        if (!basePath) return;

        try {
            const res = await fetch(`${basePath}/image`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ imageUrl: newUrl }),
            });

            if (!res.ok) throw new Error("更新失败");
            const result = await res.json();

            if (onImageUpdated) {
                onImageUpdated(result.imageUrl, result.thumbnailUrl);
            }
        } catch (err) {
            console.error(err);
            // Silent fail or toast? Original code was silent-ish but logged error
        }
    };

    const handleDeleteImage = async () => {
        const basePath = getBaseApiPath();
        if (!basePath) return;

        setIsDeleting(true);
        try {
            const res = await fetch(`${basePath}/image`, { method: "DELETE" });
            if (!res.ok) throw new Error("删除失败");

            setImageUrl("");
            if (onImageUpdated) {
                onImageUpdated(null, null);
            }
            toast?.success("图片已删除");
        } catch (err) {
            toast?.error("删除失败");
        } finally {
            setIsDeleting(false);
        }
    };

    const handleGenerateImage = async () => {
        const basePath = getBaseApiPath();
        if (!basePath) {
            toast?.error("暂不支持此类型生成");
            return;
        }

        setIsGenerating(true);
        try {
            const body: any = {};
            if (resourceType === "episode-item") {
                body.generationType = generationType;
            }

            const res = await fetch(`${basePath}/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            });

            if (!res.ok) throw new Error("提交失败");

            const data = await res.json();

            if (data.taskId) {
                toast?.info("正在生成图片，请稍候...");
                await waitForTask(data.taskId);

                // Fetch updated resource
                const refreshRes = await fetch(basePath);
                if (refreshRes.ok) {
                    const freshData = await refreshRes.json();
                    const freshItem = freshData.data || freshData;

                    if (freshItem && freshItem.imageUrl) {
                        setImageUrl(freshItem.imageUrl);
                        if (onImageUpdated) {
                            onImageUpdated(freshItem.imageUrl, freshItem.thumbnailUrl);
                        }
                        toast?.success("图片生成成功");
                    } else {
                        toast?.success("生成完成，但在更新视图时未找到图片");
                    }
                } else {
                    toast?.success("生成完成 (刷新失败)");
                }
            } else {
                toast?.success("生成任务已提交");
            }

        } catch (err) {
            console.error(err);
            toast?.error("生成失败");
        } finally {
            setIsGenerating(false);
        }
    };

    return {
        imageUrl,
        setImageUrl,
        isUploading,
        isDeleting,
        isGenerating,
        generationType,
        setGenerationType,
        handleImageUpload,
        handleImageUrlChange,
        handleDeleteImage,
        handleGenerateImage
    };
}
