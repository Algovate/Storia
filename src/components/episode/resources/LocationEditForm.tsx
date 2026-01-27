
import React, { useRef } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { Loader2, Upload, X, ImageIcon, MapPin, SunSnow } from "lucide-react";
import Image from "next/image";
import type { EpisodeLocation } from "@/types/episode";
import { useResourceForm } from "@/hooks/resources/useResourceForm";

interface LocationEditFormProps {
    location: EpisodeLocation;
    onUpdate: (id: string, updates: Partial<EpisodeLocation>) => Promise<any>;
    episodeId?: string;
}

export function LocationEditForm({ location, onUpdate, episodeId }: LocationEditFormProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const {
        formData,
        handleChange,
        handleSave,
        isSaving,
        imageUrl,
        isUploading,
        isDeleting,
        handleImageUpload,
        handleDeleteImage,
        isGenerating,
        handleGenerateImage
    } = useResourceForm<EpisodeLocation>({
        resourceId: location.id,
        resourceType: "episode-location",
        initialData: location,
        onUpdate,
        episodeId,
        validate: (data) => !data.name ? "场景名称不能为空" : null
    });

    return (
        <div className="flex flex-col h-full bg-background relative">
            {/* 1. Compact Header */}
            <div className="px-4 py-3 border-b flex items-center justify-between shrink-0 bg-muted/10">
                <div className="flex items-center gap-3 overflow-hidden">
                    <div className="flex-shrink-0">
                        <Input
                            value={formData.name}
                            onChange={(e) => handleChange("name", e.target.value)}
                            className="h-7 text-sm font-bold w-[200px] bg-transparent border-transparent hover:border-border focus:border-input px-1"
                        />
                    </div>
                </div>
                <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={isSaving}
                    className="h-7 px-3 text-xs"
                >
                    {isSaving ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                    保存
                </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 pb-20 space-y-6">

                {/* 2. Reference Image (Priority) */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <ImageIcon className="w-3.5 h-3.5" />
                            <h3 className="text-[10px] font-bold uppercase tracking-wider">场景参考</h3>
                        </div>
                    </div>

                    <div className="relative aspect-video w-full rounded-md border-2 border-dashed border-muted-foreground/20 bg-muted/10 overflow-hidden group">
                        {imageUrl ? (
                            <>
                                <Image
                                    src={imageUrl}
                                    alt="Location Ref"
                                    fill
                                    className="object-cover"
                                />
                                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Button
                                        size="icon"
                                        variant="destructive"
                                        className="h-6 w-6"
                                        onClick={handleDeleteImage}
                                        disabled={isDeleting}
                                    >
                                        {isDeleting ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
                                    </Button>
                                </div>
                            </>
                        ) : (
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground/50 gap-2">
                                <ImageIcon className="h-8 w-8 opacity-50" />
                                <span className="text-[10px] font-medium">暂无图片</span>
                            </div>
                        )}
                    </div>

                    <div className="flex gap-2">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                    handleImageUpload(file);
                                    if (fileInputRef.current) fileInputRef.current.value = "";
                                }
                            }}
                            className="hidden"
                        />
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isUploading}
                            className="flex-1 h-8 text-xs"
                        >
                            {isUploading ? <Loader2 className="h-3 w-3 mr-2 animate-spin" /> : <Upload className="h-3 w-3 mr-2" />}
                            上传
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleGenerateImage}
                            disabled={isGenerating || isUploading}
                            className="flex-1 h-8 text-xs"
                        >
                            {isGenerating ? <Loader2 className="h-3 w-3 mr-2 animate-spin" /> : "AI 生成"}
                        </Button>
                    </div>
                </div>

                {/* 3. Metadata Grid */}
                <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <MapPin className="w-3 h-3" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">场景类型</span>
                        </div>
                        <Input
                            value={formData.setting || ""}
                            onChange={(e) => handleChange("setting", e.target.value)}
                            placeholder="例如：室内、街道、森林..."
                            className="h-8 text-xs bg-muted/10 border-border/50"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <SunSnow className="w-3 h-3" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">氛围基调</span>
                        </div>
                        <Input
                            value={formData.mood || ""}
                            onChange={(e) => handleChange("mood", e.target.value)}
                            placeholder="例如：温馨、阴暗、紧张..."
                            className="h-8 text-xs bg-muted/10 border-border/50"
                        />
                    </div>
                </div>

                {/* 4. Description */}
                <div className="space-y-1.5 pt-2 border-t border-dashed border-border/50">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block">场景描述</span>
                    <Textarea
                        value={formData.description || ""}
                        onChange={(e) => handleChange("description", e.target.value)}
                        placeholder="详细描述场景的视觉细节..."
                        className="min-h-[100px] text-xs leading-relaxed bg-muted/5 resize-none"
                    />
                </div>
            </div>
        </div>
    );
}
