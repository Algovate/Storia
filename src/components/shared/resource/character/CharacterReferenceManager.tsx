"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import { X, Loader2, Image as ImageIcon, Plus, Eye } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { cn } from "@/lib/infra/utils";

// Types for the new schema
export interface ReferenceImages {
    three_view: string | null;
    sheet: string | null;
    item_design: string | null;
    action_pose: string | null;
    outfit_design: string | null;
}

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

    // Direct field values
    images: ReferenceImages;
    onImagesChange?: (newImages: ReferenceImages) => void;
}

const CATEGORIES = [
    { id: "sheet", label: "面部特写", desc: "正面/侧面大头照 (用于 AI 学习五官)", needsMetadata: false },
    { id: "three_view", label: "三视图", desc: "全身/多角度视图 (用于 AI 学习体态)", needsMetadata: false },
    { id: "item_design", label: "随身物品", desc: "武器、道具等独立参考图", needsMetadata: true },
    { id: "action_pose", label: "动作参考", desc: "特定跑跳、战斗姿势", needsMetadata: true },
    { id: "outfit_design", label: "服饰细节", desc: "服装局部或变体", needsMetadata: false },
] as const;

type ImageType = typeof CATEGORIES[number]["id"];

export function CharacterReferenceManager({
    baseApiUrl,
    readOnly = false,
    images,
    onImagesChange
}: CharacterReferenceManagerProps) {
    const [uploadingType, setUploadingType] = useState<ImageType | null>(null);
    const [deletingType, setDeletingType] = useState<ImageType | null>(null);
    const [draftFile, setDraftFile] = useState<File | null>(null);
    const [draftType, setDraftType] = useState<ImageType | null>(null);
    const [draftMetadata, setDraftMetadata] = useState("");
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Get current image URL for a type
    const getImageUrl = (type: ImageType): string | null => images[type];

    const handleUploadClick = (type: ImageType) => {
        const category = CATEGORIES.find(c => c.id === type);
        if (category?.needsMetadata) {
            // For types that need metadata, set draft mode
            setDraftType(type);
            setTimeout(() => fileInputRef.current?.click(), 0);
        } else {
            // Direct upload
            setDraftType(type);
            setTimeout(() => fileInputRef.current?.click(), 0);
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !draftType) return;
        e.target.value = "";

        const category = CATEGORIES.find(c => c.id === draftType);
        if (category?.needsMetadata) {
            setDraftFile(file);
            setDraftMetadata("");
        } else {
            // Direct upload without metadata
            handleUpload(file, draftType);
        }
    };

    const handleDraftSubmit = () => {
        if (!draftFile || !draftType) return;
        handleUpload(draftFile, draftType);
    };

    const handleDraftCancel = () => {
        setDraftFile(null);
        setDraftType(null);
        setDraftMetadata("");
    };

    const handleUpload = async (file: File, type: ImageType) => {
        if (readOnly || !baseApiUrl || !onImagesChange) return;
        setUploadingType(type);
        const formData = new FormData();
        formData.append("file", file);
        formData.append("imageType", type);
        // Note: metadata is currently not used by backend, but present in UI
        if (draftMetadata) {
            formData.append("metadata", draftMetadata);
        }

        try {
            const res = await fetch(`${baseApiUrl}/reference-images`, {
                method: "POST",
                body: formData,
            });

            if (!res.ok) throw new Error("Upload failed");

            const result = await res.json();
            const imageUrl = result.data?.imageUrl || result.imageUrl;

            // Update local state
            onImagesChange({
                ...images,
                [type]: imageUrl
            });

            handleDraftCancel();
        } catch (error) {
            console.error("Upload failed", error);
        } finally {
            setUploadingType(null);
        }
    };

    const handleDelete = async (type: ImageType) => {
        if (readOnly || !baseApiUrl || !onImagesChange) return;
        if (!confirm("确定要删除这张参考图吗？")) return;

        setDeletingType(type);
        try {
            const res = await fetch(
                `${baseApiUrl}/reference-images?imageId=${type}`,
                { method: "DELETE" }
            );

            if (!res.ok) throw new Error("Delete failed");

            onImagesChange({
                ...images,
                [type]: null
            });
        } catch (error) {
            console.error("Delete failed", error);
        } finally {
            setDeletingType(null);
        }
    };

    return (
        <div className="space-y-4">
            <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="image/*"
                onChange={handleFileSelect}
            />

            {/* Draft Modal for metadata input */}
            {draftFile && draftType && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-background rounded-lg shadow-xl max-w-sm w-full p-4 space-y-4">
                        <div className="relative aspect-square rounded-lg overflow-hidden bg-muted">
                            <Image
                                src={URL.createObjectURL(draftFile)}
                                alt="Preview"
                                fill
                                className="object-contain"
                            />
                        </div>
                        <Input
                            placeholder={draftType === "item_design" ? "物品名称..." : "姿势描述..."}
                            value={draftMetadata}
                            onChange={e => setDraftMetadata(e.target.value)}
                            autoFocus
                            onKeyDown={(e) => e.key === 'Enter' && handleDraftSubmit()}
                        />
                        <div className="flex gap-2">
                            <Button variant="outline" className="flex-1" onClick={handleDraftCancel}>
                                取消
                            </Button>
                            <Button className="flex-1" onClick={handleDraftSubmit} disabled={uploadingType !== null}>
                                {uploadingType ? <Loader2 className="h-4 w-4 animate-spin" /> : "确认上传"}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Compact Grid Layout - All 5 slots visible */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                {CATEGORIES.map((category) => {
                    const imageUrl = getImageUrl(category.id);
                    const isUploading = uploadingType === category.id;
                    const isDeleting = deletingType === category.id;

                    return (
                        <div
                            key={category.id}
                            className="relative flex flex-col aspect-[3/4] rounded-lg border bg-muted/10 overflow-hidden hover:shadow-md transition-all hover:border-primary/50 group"
                        >
                            {/* Header Label */}
                            <div className="absolute top-0 left-0 right-0 p-1.5 bg-gradient-to-b from-black/60 to-transparent z-10">
                                <span className="text-[10px] font-medium text-white">
                                    {category.label}
                                </span>
                            </div>

                            {/* Content */}
                            <div className="flex-1 relative">
                                {imageUrl ? (
                                    <>
                                        <Image
                                            src={imageUrl}
                                            alt={category.label}
                                            fill
                                            className="object-cover"
                                        />
                                        {/* Hover Actions */}
                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-2">
                                            {readOnly ? (
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    className="h-7 text-xs w-full"
                                                    onClick={() => window.open(imageUrl, '_blank')}
                                                >
                                                    <Eye className="h-3 w-3 mr-1" /> 查看
                                                </Button>
                                            ) : (
                                                <>
                                                    <Button
                                                        variant="secondary"
                                                        size="sm"
                                                        className="h-7 text-xs w-full"
                                                        onClick={() => handleUploadClick(category.id)}
                                                        disabled={isUploading || isDeleting}
                                                    >
                                                        <ImageIcon className="h-3 w-3 mr-1" /> 替换
                                                    </Button>
                                                    <Button
                                                        variant="destructive"
                                                        size="sm"
                                                        className="h-7 text-xs w-full"
                                                        onClick={() => handleDelete(category.id)}
                                                        disabled={isUploading || isDeleting}
                                                    >
                                                        {isDeleting ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3 mr-1" />}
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
                                        onClick={() => !readOnly && !isUploading && handleUploadClick(category.id)}
                                    >
                                        {isUploading ? (
                                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                        ) : (
                                            <>
                                                <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                                                    <Plus className="h-5 w-5 text-muted-foreground" />
                                                </div>
                                                <span className="text-[10px] text-muted-foreground text-center px-2 line-clamp-2">
                                                    {category.desc}
                                                </span>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
