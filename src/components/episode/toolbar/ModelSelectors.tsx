"use client";

import { useState } from "react";
import { Film, Palette, Lock } from "lucide-react";
import type { Episode } from "@/types/episode";
import { VIDEO_MODELS, IMAGE_GEN_MODELS as IMAGE_MODELS } from "@/lib/constants";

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
                    <Film className="h-3 w-3 text-muted-foreground shrink-0" />
                    <span className="whitespace-nowrap">{selectedVideoLabel}</span>
                    {isVideoLocked && <Lock className="h-2.5 w-2.5 text-amber-600 shrink-0" />}
                </button>
                {openDropdown === 'video' && !isVideoLocked && !isUpdatingVideo && (
                    <>
                        <div className="fixed inset-0 z-40" onClick={() => setOpenDropdown(null)} />
                        <div className="absolute z-50 mt-1 left-0 bg-popover border rounded-lg shadow-lg min-w-[140px] w-max max-w-[300px]">
                            {VIDEO_MODELS.map((model) => (
                                <button
                                    key={model.value}
                                    onClick={() => handleVideoModelChange(model.value)}
                                    className={`w-full flex items-center justify-between px-3 py-1.5 text-xs hover:bg-muted/50 text-left whitespace-nowrap gap-4 ${currentVideoModel === model.value ? 'bg-primary/10' : ''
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
                    <Palette className="h-3 w-3 text-muted-foreground shrink-0" />
                    <span className="whitespace-nowrap">{selectedImageLabel}</span>
                    {isImageLocked && <Lock className="h-2.5 w-2.5 text-amber-600 shrink-0" />}
                </button>
                {openDropdown === 'image' && !isImageLocked && !isUpdatingImage && (
                    <>
                        <div className="fixed inset-0 z-40" onClick={() => setOpenDropdown(null)} />
                        <div className="absolute z-50 mt-1 left-0 bg-popover border rounded-lg shadow-lg min-w-[120px] w-max max-w-[300px]">
                            {IMAGE_MODELS.map((model) => (
                                <button
                                    key={model.value}
                                    onClick={() => handleImageModelChange(model.value)}
                                    className={`w-full flex items-center justify-between px-3 py-1.5 text-xs hover:bg-muted/50 text-left whitespace-nowrap gap-4 ${currentImageModel === model.value ? 'bg-primary/10' : ''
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
