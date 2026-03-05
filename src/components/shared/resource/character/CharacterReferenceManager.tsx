"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import { X, Loader2, Image as ImageIcon, Plus, Eye } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/infra/utils";

export interface CharacterReferenceManagerProps {
    /**
     * Base URL for the API endpoint (without /reference-images)
     * e.g. /api/episodes/[id]/characters/[charId]/forms/[formId]
     * OR /api/series/[id]/characters/[charId]/forms/[formId]
     * Required unless readOnly is true
     */
    baseApiUrl?: string;

    /** If true, disables upload/delete actions */
    readOnly?: boolean;

    /** Current three-view image URL */
    threeViewImageUrl: string | null;

    /** Called when the image changes (upload or delete) */
    onImageChange?: (newUrl: string | null) => void;
}

export function CharacterReferenceManager({
    baseApiUrl,
    readOnly = false,
    threeViewImageUrl,
    onImageChange,
}: CharacterReferenceManagerProps) {
    const [uploading, setUploading] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleUpload = async (file: File) => {
        if (readOnly || !baseApiUrl || !onImageChange) return;
        setUploading(true);
        const formData = new FormData();
        formData.append("file", file);
        formData.append("imageType", "three_view");

        try {
            const res = await fetch(`${baseApiUrl}/reference-images`, {
                method: "POST",
                body: formData,
            });
            if (!res.ok) throw new Error("Upload failed");
            const result = await res.json();
            onImageChange(result.data?.imageUrl ?? null);
        } catch (error) {
            console.error("Upload failed", error);
        } finally {
            setUploading(false);
        }
    };

    const handleDelete = async () => {
        if (readOnly || !baseApiUrl || !onImageChange) return;
        if (!confirm("确定要删除这张参考图吗？")) return;

        setDeleting(true);
        try {
            const res = await fetch(
                `${baseApiUrl}/reference-images?imageType=three_view`,
                { method: "DELETE" }
            );
            if (!res.ok) throw new Error("Delete failed");
            onImageChange(null);
        } catch (error) {
            console.error("Delete failed", error);
        } finally {
            setDeleting(false);
        }
    };

    const busy = uploading || deleting;

    return (
        <div
            className="relative flex flex-col aspect-video rounded-lg border bg-muted/10 overflow-hidden hover:shadow-md transition-all hover:border-primary/50 group"
        >
            {/* Header Label */}
            <div className="absolute top-0 left-0 right-0 p-1.5 bg-gradient-to-b from-black/60 to-transparent z-10">
                <span className="text-[10px] font-medium text-white">三视图</span>
            </div>

            {/* Content */}
            <div className="flex-1 relative">
                {threeViewImageUrl ? (
                    <>
                        <Image
                            src={threeViewImageUrl}
                            alt="三视图"
                            fill
                            className="object-contain"
                        />
                        {/* Hover Actions */}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-2">
                            {readOnly ? (
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    className="h-7 text-xs w-full"
                                    onClick={() => window.open(threeViewImageUrl, "_blank")}
                                >
                                    <Eye className="h-3 w-3 mr-1" /> 查看
                                </Button>
                            ) : (
                                <>
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        className="h-7 text-xs w-full"
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={busy}
                                    >
                                        <ImageIcon className="h-3 w-3 mr-1" /> 替换
                                    </Button>
                                    <Button
                                        variant="destructive"
                                        size="sm"
                                        className="h-7 text-xs w-full"
                                        onClick={handleDelete}
                                        disabled={busy}
                                    >
                                        {deleting ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3 mr-1" />}
                                        删除
                                    </Button>
                                </>
                            )}
                        </div>
                    </>
                ) : (
                    /* Empty State */
                    <div
                        className={cn(
                            "absolute inset-0 flex flex-col items-center justify-center transition-colors",
                            !readOnly ? "cursor-pointer hover:bg-muted/30" : "cursor-default"
                        )}
                        onClick={() => !readOnly && !busy && fileInputRef.current?.click()}
                    >
                        {uploading ? (
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        ) : (
                            <>
                                <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                                    <Plus className="h-5 w-5 text-muted-foreground" />
                                </div>
                                <span className="text-[10px] text-muted-foreground text-center px-2">
                                    正面、侧面、背面全身视图
                                </span>
                            </>
                        )}
                    </div>
                )}
            </div>

            <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="image/*"
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) { e.target.value = ""; handleUpload(file); }
                }}
            />
        </div>
    );
}
