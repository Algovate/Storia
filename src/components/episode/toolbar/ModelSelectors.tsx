"use client";

import { useState } from "react";
import { Film, Palette, Lock } from "lucide-react";
import type { Episode } from "@/types/episode";

interface ModelSelectorsProps {
    episode: Episode | null;
    onVideoModelChange: (model: string) => Promise<void>;
    onImageModelChange: (model: string) => Promise<void>;
}

interface ProductionLocks {
    videoModel?: string;
    imageGenModel?: string;
    imageResolution?: string;
    highFidelityMode?: boolean;
}

const VIDEO_MODELS = [
    { value: "local-ffmpeg", label: "镜头动效" },
    { value: "volcengine-seedance", label: "豆包 Seedance 1.5" },
    { value: "volcengine-seedance-pro-fast", label: "豆包 Seedance 1.0" },
    { value: "sora2", label: "OpenAI Sora 2" },
    { value: "gptproto-sora2", label: "Sora 2 智能" },
    { value: "gptproto-sora2-pro", label: "Sora 2 Pro 智能" },
    { value: "gptproto-sora2-official", label: "Sora 2 Official" },
    { value: "gptproto-sora2-pro-official", label: "Sora 2 Pro Official" },
    { value: "gptproto-sora2-v3", label: "Sora 2 V3" },
    { value: "gptproto-sora2-pro-v3", label: "Sora 2 Pro V3" },
    { value: "gptproto-sora2-reverse", label: "Sora 2 长视频" },
    { value: "gptproto-sora2-pro-reverse", label: "Sora 2 Pro 长视频" },
];

const IMAGE_MODELS = [
    { value: "doubao", label: "豆包 (Doubao)" },
    { value: "gemini", label: "Gemini (Auto)" },
    { value: "models/gemini-3-flash-preview", label: "Gemini 3 Flash (Preview)" },
    { value: "models/gemini-3-pro-image-preview", label: "Gemini 3 Pro Image (Preview)" },
];

export function ModelSelectors({
    episode,
    onVideoModelChange,
    onImageModelChange,
}: ModelSelectorsProps) {
    const [isUpdatingVideo, setIsUpdatingVideo] = useState(false);
    const [isUpdatingImage, setIsUpdatingImage] = useState(false);
    const [openDropdown, setOpenDropdown] = useState<'video' | 'image' | null>(null);

    // Parse production locks from series
    const productionLocks = episode?.series?.productionLocks
        ? (typeof episode.series.productionLocks === "string"
            ? JSON.parse(episode.series.productionLocks)
            : episode.series.productionLocks) as ProductionLocks
        : null;

    const isVideoLocked = !!productionLocks?.videoModel;
    const isImageLocked = !!productionLocks?.imageGenModel;

    const currentVideoModel = episode?.videoModel || "volcengine-seedance";
    const currentImageModel = episode?.imageGenModel || "doubao";

    const selectedVideoLabel = VIDEO_MODELS.find(m => m.value === currentVideoModel)?.label || currentVideoModel;
    const selectedImageLabel = IMAGE_MODELS.find(m => m.value === currentImageModel)?.label || currentImageModel;

    const handleVideoModelChange = async (value: string) => {
        if (isVideoLocked || isUpdatingVideo) return;
        setIsUpdatingVideo(true);
        setOpenDropdown(null);
        try {
            await onVideoModelChange(value);
        } finally {
            setIsUpdatingVideo(false);
        }
    };

    const handleImageModelChange = async (value: string) => {
        if (isImageLocked || isUpdatingImage) return;
        setIsUpdatingImage(true);
        setOpenDropdown(null);
        try {
            await onImageModelChange(value);
        } finally {
            setIsUpdatingImage(false);
        }
    };

    return (
        <div className="flex items-center gap-2">
            {/* Video Model Selector */}
            <div className="relative">
                <button
                    onClick={() => !isVideoLocked && !isUpdatingVideo && setOpenDropdown(openDropdown === 'video' ? null : 'video')}
                    disabled={isVideoLocked || isUpdatingVideo}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs border transition-colors ${isVideoLocked || isUpdatingVideo
                        ? 'bg-muted/50 text-muted-foreground cursor-not-allowed'
                        : 'bg-background hover:bg-muted/50 border-input'
                        }`}
                    title={isVideoLocked ? "系列锁定" : "视频生成模型"}
                >
                    <Film className="h-3 w-3 text-muted-foreground" />
                    <span>{selectedVideoLabel}</span>
                    {isVideoLocked && <Lock className="h-2.5 w-2.5 text-amber-600" />}
                </button>
                {openDropdown === 'video' && !isVideoLocked && !isUpdatingVideo && (
                    <>
                        <div className="fixed inset-0 z-40" onClick={() => setOpenDropdown(null)} />
                        <div className="absolute z-50 mt-1 left-0 bg-popover border rounded-lg shadow-lg min-w-[140px]">
                            {VIDEO_MODELS.map((model) => (
                                <button
                                    key={model.value}
                                    onClick={() => handleVideoModelChange(model.value)}
                                    className={`w-full flex items-center justify-between px-3 py-1.5 text-xs hover:bg-muted/50 text-left ${currentVideoModel === model.value ? 'bg-primary/10' : ''
                                        }`}
                                >
                                    {model.label}
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </div>

            {/* Image Model Selector */}
            <div className="relative">
                <button
                    onClick={() => !isImageLocked && !isUpdatingImage && setOpenDropdown(openDropdown === 'image' ? null : 'image')}
                    disabled={isImageLocked || isUpdatingImage}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs border transition-colors ${isImageLocked || isUpdatingImage
                        ? 'bg-muted/50 text-muted-foreground cursor-not-allowed'
                        : 'bg-background hover:bg-muted/50 border-input'
                        }`}
                    title={isImageLocked ? "系列锁定" : "图像生成模型"}
                >
                    <Palette className="h-3 w-3 text-muted-foreground" />
                    <span>{selectedImageLabel}</span>
                    {isImageLocked && <Lock className="h-2.5 w-2.5 text-amber-600" />}
                </button>
                {openDropdown === 'image' && !isImageLocked && !isUpdatingImage && (
                    <>
                        <div className="fixed inset-0 z-40" onClick={() => setOpenDropdown(null)} />
                        <div className="absolute z-50 mt-1 left-0 bg-popover border rounded-lg shadow-lg min-w-[120px]">
                            {IMAGE_MODELS.map((model) => (
                                <button
                                    key={model.value}
                                    onClick={() => handleImageModelChange(model.value)}
                                    className={`w-full flex items-center justify-between px-3 py-1.5 text-xs hover:bg-muted/50 text-left ${currentImageModel === model.value ? 'bg-primary/10' : ''
                                        }`}
                                >
                                    {model.label}
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
