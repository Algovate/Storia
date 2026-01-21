"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import { Upload, X, Loader2, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui";

export interface StyleReferenceImage {
    imageUrl: string;
    thumbnailUrl?: string | null;
}

interface StyleReferenceUploaderProps {
    images: StyleReferenceImage[];
    onUpload: (file: File) => Promise<void>;
    onDelete: (index: number) => Promise<void>;
    isLoading?: boolean;
    isUploading?: boolean;
    maxImages?: number;
    description?: string;
}

export function StyleReferenceUploader({
    images,
    onUpload,
    onDelete,
    isLoading = false,
    isUploading = false,
    maxImages = 10,
    description = "支持多张参考图，用于更好地定义风格"
}: StyleReferenceUploaderProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [deletingIndex, setDeletingIndex] = useState<number | null>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Reset input value to allow selecting same file again
        e.target.value = "";

        await onUpload(file);
    };

    const handleDelete = async (index: number) => {
        setDeletingIndex(index);
        try {
            await onDelete(index);
        } finally {
            setDeletingIndex(null);
        }
    };

    return (
        <div className="p-6 rounded-xl border bg-card shadow-sm space-y-4">
            {/* Upload Button */}
            <div className="flex items-center gap-4">
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                />
                <Button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading || isLoading || images.length >= maxImages}
                    variant="outline"
                    className="flex items-center gap-2"
                >
                    {isUploading ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            上传中...
                        </>
                    ) : (
                        <>
                            <Upload className="h-4 w-4" />
                            上传参考图
                        </>
                    )}
                </Button>
                <span className="text-sm text-muted-foreground">
                    {description}
                </span>
            </div>

            {/* Images Grid */}
            {isLoading ? (
                <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
            ) : images.length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {images.map((img, index) => (
                        <div
                            key={index}
                            className="relative group aspect-square rounded-lg border border-input bg-muted overflow-hidden"
                        >
                            <Image
                                src={img.thumbnailUrl || img.imageUrl}
                                alt={`风格参考图 ${index + 1}`}
                                fill
                                sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
                                className="object-cover"
                            />
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                <Button
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => handleDelete(index)}
                                    disabled={deletingIndex === index}
                                    className="flex items-center gap-2"
                                >
                                    {deletingIndex === index ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                        <X className="h-3 w-3" />
                                    )}
                                    删除
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed border-muted rounded-lg">
                    <ImageIcon className="h-12 w-12 text-muted-foreground mb-4" />
                    <p className="text-sm text-muted-foreground mb-2">暂无风格参考图</p>
                    <p className="text-xs text-muted-foreground">上传参考图以统一生成风格</p>
                </div>
            )}
        </div>
    );
}
