"use client";

import { useState } from "react";
import { Film, Palette, Lock, Loader2 } from "lucide-react";
import type { Episode } from "@/types/episode";
import { useActiveModels } from "@/hooks/useActiveModels";
import { 
    VIDEO_MODELS as FALLBACK_VIDEO_MODELS, 
    IMAGE_GEN_MODELS as FALLBACK_IMAGE_MODELS,
    DEFAULT_VIDEO_MODEL,
    DEFAULT_IMAGE_MODEL,
} from "@/lib/config/constants";
import { cn } from "@/lib/infra/utils";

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

    // Fetch active models dynamically with capabilities
    const { models: activeVideoModels, isLoading: isLoadingVideo } = useActiveModels("video", { withCapabilities: true });
    const { models: activeImageModels, isLoading: isLoadingImage } = useActiveModels("image");

    const videoOptions = activeVideoModels.length > 0
        ? activeVideoModels.map(m => ({ 
            value: m.id, 
            label: m.name, 
            badge: m.badge,
            detailedCapabilities: m.detailedCapabilities as { maxDuration?: number; supportedDurations?: number[] } | undefined
        }))
        : FALLBACK_VIDEO_MODELS;

    const imageOptions = activeImageModels.length > 0
        ? activeImageModels.map(m => ({ value: m.id, label: m.name, badge: m.badge }))
        : FALLBACK_IMAGE_MODELS;

    // Parse production locks from series
    const productionLocks = episode?.series?.productionLocks
        ? (typeof episode.series.productionLocks === "string"
            ? JSON.parse(episode.series.productionLocks)
            : episode.series.productionLocks) as ProductionLocks
        : null;

    const isVideoLocked = !!productionLocks?.videoModel;
    const isImageLocked = !!productionLocks?.imageGenModel;

    const currentVideoModel = episode?.videoModel || DEFAULT_VIDEO_MODEL;
    const currentImageModel = episode?.imageGenModel || DEFAULT_IMAGE_MODEL;

    const selectedVideoLabel = videoOptions.find(m => m.value === currentVideoModel)?.label || currentVideoModel;
    const selectedImageLabel = imageOptions.find(m => m.value === currentImageModel)?.label || currentImageModel;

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
                    disabled={isVideoLocked || isUpdatingVideo || isLoadingVideo}
                    className={cn(
                        "flex items-center gap-1.5 px-2 py-1 rounded text-xs border transition-colors",
                        isVideoLocked || isUpdatingVideo || isLoadingVideo
                            ? 'bg-muted/50 text-muted-foreground cursor-not-allowed'
                            : 'bg-background hover:bg-muted/50 border-input'
                    )}
                    title={isVideoLocked ? "系列锁定" : "视频生成模型"}
                >
                    {isLoadingVideo ? (
                        <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                    ) : (
                        <Film className="h-3 w-3 text-muted-foreground shrink-0" />
                    )}
                    <span className="whitespace-nowrap">{selectedVideoLabel}</span>
                    {isVideoLocked && <Lock className="h-2.5 w-2.5 text-amber-600 shrink-0" />}
                </button>
                {openDropdown === 'video' && !isVideoLocked && !isUpdatingVideo && (
                    <>
                        <div className="fixed inset-0 z-40" onClick={() => setOpenDropdown(null)} />
                        <div className="absolute z-50 mt-1 left-0 bg-popover border rounded-lg shadow-lg min-w-[140px] w-max max-w-[300px] overflow-hidden">
                            <div className="py-1">
                                {videoOptions.map((model) => {
                                    const caps = 'detailedCapabilities' in model ? model.detailedCapabilities : undefined;
                                    const durationInfo = caps?.supportedDurations 
                                        ? `${caps.supportedDurations.join('/')}s`
                                        : caps?.maxDuration 
                                            ? `最大${caps.maxDuration}s`
                                            : null;
                                    
                                    return (
                                        <button
                                            key={model.value}
                                            onClick={() => handleVideoModelChange(model.value)}
                                            className={cn(
                                                "w-full flex flex-col items-start px-3 py-2 text-xs hover:bg-muted text-left gap-1",
                                                currentVideoModel === model.value && 'bg-primary/10 text-primary font-medium'
                                            )}
                                            title={caps ? `时长限制: ${durationInfo || '无限制'}` : undefined}
                                        >
                                            <div className="flex items-center justify-between w-full gap-4">
                                                <span>{model.label}</span>
                                                {model.badge && (
                                                    <span className="text-[10px] px-1 py-0.5 rounded bg-muted/50 text-muted-foreground shrink-0">{model.badge}</span>
                                                )}
                                            </div>
                                            {durationInfo && (
                                                <span className="text-[10px] text-muted-foreground font-normal">
                                                    {durationInfo}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Image Model Selector */}
            <div className="relative">
                <button
                    onClick={() => !isImageLocked && !isUpdatingImage && setOpenDropdown(openDropdown === 'image' ? null : 'image')}
                    disabled={isImageLocked || isUpdatingImage || isLoadingImage}
                    className={cn(
                        "flex items-center gap-1.5 px-2 py-1 rounded text-xs border transition-colors",
                        isImageLocked || isUpdatingImage || isLoadingImage
                            ? 'bg-muted/50 text-muted-foreground cursor-not-allowed'
                            : 'bg-background hover:bg-muted/50 border-input'
                    )}
                    title={isImageLocked ? "系列锁定" : "图像生成模型"}
                >
                    {isLoadingImage ? (
                        <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                    ) : (
                        <Palette className="h-3 w-3 text-muted-foreground shrink-0" />
                    )}
                    <span className="whitespace-nowrap">{selectedImageLabel}</span>
                    {isImageLocked && <Lock className="h-2.5 w-2.5 text-amber-600 shrink-0" />}
                </button>
                {openDropdown === 'image' && !isImageLocked && !isUpdatingImage && (
                    <>
                        <div className="fixed inset-0 z-40" onClick={() => setOpenDropdown(null)} />
                        <div className="absolute z-50 mt-1 left-0 bg-popover border rounded-lg shadow-lg min-w-[140px] w-max max-w-[300px] overflow-hidden">
                            <div className="py-1">
                                {imageOptions.map((model) => (
                                    <button
                                        key={model.value}
                                        onClick={() => handleImageModelChange(model.value)}
                                        className={cn(
                                            "w-full flex items-center justify-between px-3 py-1.5 text-xs hover:bg-muted text-left whitespace-nowrap gap-4",
                                            currentImageModel === model.value && 'bg-primary/10 text-primary font-medium'
                                        )}
                                    >
                                        <span>{model.label}</span>
                                        {model.badge && (
                                            <span className="text-[10px] px-1 py-0.5 rounded bg-muted/50 text-muted-foreground">{model.badge}</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
