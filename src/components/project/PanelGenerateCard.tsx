"use client";

import { useMemo, useState, useRef, useEffect } from "react";
import Image from "next/image";
import { Button, Card, CardContent, Badge } from "@/components/ui";
import { Loader2, Wand2, RotateCcw, CheckCircle, XCircle, Clock, Mic, Video as VideoIcon, Play, Pause, FileVideo } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Panel } from "@/types/project";
import type { SubtitleType } from "@/types/subtitleTypes";
import type { DialogueConfig, SFXConfig } from "@/lib/textOverlay";
import { useSubtitleImageProcessing } from "@/hooks/useSubtitleImageProcessing";

interface PanelGenerateCardProps {
    panel: Panel;
    index: number;
    isGenerating: boolean;
    isRegenerating: boolean;
    onRegenerate: () => void;
    onGenerateAudio?: () => Promise<void>;
    onGenerateVideo?: () => Promise<void>;
    comicMode?: string; // "normal" | "action"
    subtitleType?: SubtitleType; // "all" | "dialogue" | "sfx" | "none"
    priority?: boolean; // Add priority for LCP optimization
}

export function PanelGenerateCard({
    panel,
    index,
    isGenerating,
    isRegenerating,
    onRegenerate,
    onGenerateAudio,
    onGenerateVideo,
    comicMode,
    subtitleType = "all",
    priority = false,
}: PanelGenerateCardProps) {
    const hasImage = !!panel.imageUrl;
    const isActionMode = comicMode === "action";
    const hasCleanVersion = !!panel.cleanImageUrl;
    const hasComicVersion = !!panel.comicImageUrl;

    const [isAudioLoading, setIsAudioLoading] = useState(false);
    const [isVideoLoading, setIsVideoLoading] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Cleanup audio on unmount
    useEffect(() => {
        return () => {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
            }
        };
    }, []);

    // Stop playing if audio url changes
    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.pause();
            setIsPlaying(false);
            audioRef.current = null;
        }
    }, [panel.audioUrl]);

    const handleGenerateAudio = async () => {
        if (!onGenerateAudio) return;
        setIsAudioLoading(true);
        try {
            await onGenerateAudio();
        } finally {
            setIsAudioLoading(false);
        }
    };

    const handleGenerateVideo = async () => {
        if (!onGenerateVideo) return;
        setIsVideoLoading(true);
        try {
            await onGenerateVideo();
        } finally {
            setIsVideoLoading(false);
        }
    };

    const toggleAudio = () => {
        if (!panel.audioUrl) return;

        if (isPlaying) {
            audioRef.current?.pause();
            setIsPlaying(false);
        } else {
            if (!audioRef.current) {
                audioRef.current = new Audio(panel.audioUrl);
                audioRef.current.onended = () => setIsPlaying(false);
                audioRef.current.onerror = () => setIsPlaying(false);
            }
            audioRef.current.play().catch(() => setIsPlaying(false));
            setIsPlaying(true);
        }
    };

    // Parse dialogue and SFX configs
    const dialogueConfig: DialogueConfig | undefined = useMemo(() => {
        if (!panel.dialogue) return undefined;
        return {
            text: panel.dialogue,
            position: "bottom_center",
            style: "speech_bubble",
        };
    }, [panel.dialogue]);

    const sfxConfig: SFXConfig | undefined = useMemo(() => {
        if (!panel.sfxConfig) return undefined;
        try {
            return JSON.parse(panel.sfxConfig) as SFXConfig;
        } catch {
            return undefined;
        }
    }, [panel.sfxConfig]);

    // Determine base image URL based on subtitle type
    const baseImageUrl = useMemo(() => {
        if (!isActionMode || !hasCleanVersion || !hasComicVersion) {
            return panel.imageUrl;
        }

        switch (subtitleType) {
            case "none":
                return panel.cleanImageUrl || panel.imageUrl;
            case "all":
                return panel.comicImageUrl || panel.imageUrl;
            case "dialogue":
            case "sfx":
                // Will be processed dynamically
                return panel.cleanImageUrl || panel.imageUrl;
            default:
                return panel.imageUrl;
        }
    }, [isActionMode, hasCleanVersion, hasComicVersion, subtitleType, panel.cleanImageUrl, panel.comicImageUrl, panel.imageUrl]);

    // Use custom hook for subtitle image processing
    const { processedImageUrl, isProcessing } = useSubtitleImageProcessing({
        cleanImageUrl: panel.cleanImageUrl,
        dialogueConfig,
        sfxConfig,
        subtitleType,
    });

    // Determine final display image URL
    const displayImageUrl = useMemo(() => {
        if (processedImageUrl) {
            return processedImageUrl;
        }
        return baseImageUrl;
    }, [processedImageUrl, baseImageUrl]);

    /**
     * Determine if dialogue text should be shown below the image card.
     * 
     * The goal is to avoid duplicate display - if dialogue is already rendered
     * IN the image (via comic version or dynamic overlay), don't show it again below.
     * 
     * Decision matrix for Action Mode:
     * | subtitleType | hasComicVersion | processedImage | Show Text Below? |
     * |--------------|-----------------|----------------|------------------|
     * | "all"        | true            | -              | NO (in comic)    |
     * | "dialogue"   | -               | true           | NO (in overlay)  |
     * | "sfx"        | -               | -              | YES              |
     * | "none"       | -               | -              | YES              |
     * 
     * For Normal Mode (non-action), always show dialogue text below.
     */
    const isDialogueRenderedInImage = useMemo(() => {
        if (!isActionMode) return false;
        // Comic version has both dialogue and SFX baked in
        if (subtitleType === "all" && hasComicVersion) return true;
        // Dynamic overlay successfully rendered dialogue
        if (subtitleType === "dialogue" && processedImageUrl) return true;
        return false;
    }, [isActionMode, subtitleType, hasComicVersion, processedImageUrl]);

    const shouldShowDialogueText = useMemo(() => {
        if (!panel.dialogue) return false;
        return !isDialogueRenderedInImage;
    }, [panel.dialogue, isDialogueRenderedInImage]);

    return (
        <Card
            className={cn(
                "overflow-hidden transition-all hover:shadow-lg relative",
                (isGenerating || isRegenerating) && "ring-2 ring-primary shadow-xl"
            )}
        >
            {/* Panel image */}
            <div className="aspect-[4/3] bg-gradient-to-br from-muted to-muted/50 relative group">
                {hasImage && !isRegenerating && displayImageUrl ? (
                    <>
                        {isProcessing && (
                            <div className="absolute inset-0 bg-black/20 flex items-center justify-center z-10">
                                <Loader2 className="h-6 w-6 animate-spin text-white" />
                            </div>
                        )}
                        <Image
                            src={displayImageUrl}
                            alt={`Panel ${index + 1}`}
                            fill
                            className="object-cover"
                            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                            priority={priority}
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                            <Button
                                size="sm"
                                variant="secondary"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onRegenerate();
                                }}
                                disabled={isRegenerating || isGenerating}
                                className="shadow-lg"
                            >
                                <RotateCcw className="h-3 w-3 mr-1" />
                                重新生成
                            </Button>
                        </div>
                    </>
                ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                        {isGenerating || isRegenerating ? (
                            <div className="text-center">
                                <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-3" />
                                <span className="text-sm font-medium text-foreground">
                                    {isRegenerating ? "重新生成中..." : "生成中..."}
                                </span>
                                <div className="mt-2 text-xs text-muted-foreground">
                                    分镜 {index + 1}
                                </div>
                            </div>
                        ) : (
                            <div className="text-center">
                                <Wand2 className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                                <span className="text-sm text-muted-foreground">待生成</span>
                            </div>
                        )}
                    </div>
                )}

                {/* Panel number badge */}
                <div className="absolute top-3 left-3 h-7 w-7 rounded-lg bg-black/70 backdrop-blur-sm text-white flex items-center justify-center text-xs font-bold shadow-lg">
                    {index + 1}
                </div>

                {/* Status icon */}
                {hasImage && (
                    <div className="absolute top-3 right-3">
                        {panel.status === "APPROVED" ? (
                            <div className="h-7 w-7 rounded-lg bg-green-500 flex items-center justify-center shadow-lg">
                                <CheckCircle className="h-4 w-4 text-white" />
                            </div>
                        ) : panel.status === "REJECTED" ? (
                            <div className="h-7 w-7 rounded-lg bg-red-500 flex items-center justify-center shadow-lg">
                                <XCircle className="h-4 w-4 text-white" />
                            </div>
                        ) : panel.status === "FAILED" ? (
                            <div className="h-7 w-7 rounded-lg bg-red-600 flex items-center justify-center shadow-lg">
                                <XCircle className="h-4 w-4 text-white" />
                            </div>
                        ) : (
                            <div className="h-7 w-7 rounded-lg bg-blue-500 flex items-center justify-center shadow-lg">
                                <CheckCircle className="h-4 w-4 text-white" />
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Panel info */}
            <CardContent className="p-4 space-y-2">
                <p className="text-sm font-medium line-clamp-2 leading-snug">{panel.action}</p>
                {/* Only show dialogue text if it's not already in the image */}
                {shouldShowDialogueText && (
                    <p className="text-xs text-muted-foreground italic line-clamp-1">
                        &quot;{panel.dialogue}&quot;
                    </p>
                )}
                {/* Only show status badge for non-image states */}
                {(!hasImage || isRegenerating) && (
                    <div className="flex items-center gap-2 pt-2 border-t">
                        {!hasImage && !isRegenerating && (
                            <Badge variant="outline" className="text-xs">
                                <Clock className="h-3 w-3 mr-1" />
                                待生成
                            </Badge>
                        )}
                        {isRegenerating && (
                            <Badge variant="outline" className="text-xs">
                                <Clock className="h-3 w-3 mr-1" />
                                重新生成中
                            </Badge>
                        )}
                    </div>
                )}

                {/* Audio/Video Controls */}
                {hasImage && !isGenerating && !isRegenerating && (
                    <div className="flex items-center gap-2 pt-2 border-t mt-2">
                        {/* Audio Control */}
                        {panel.audioUrl ? (
                            <Button
                                variant={isPlaying ? "secondary" : "outline"}
                                size="sm"
                                className="h-7 text-xs px-2 flex-1"
                                onClick={toggleAudio}
                            >
                                {isPlaying ? (
                                    <>
                                        <Pause className="h-3 w-3 mr-1 text-primary animate-pulse" />
                                        播放中...
                                    </>
                                ) : (
                                    <>
                                        <Play className="h-3 w-3 mr-1 text-blue-500" />
                                        播放旁白
                                    </>
                                )}
                            </Button>
                        ) : (
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs px-2 flex-1"
                                onClick={handleGenerateAudio}
                                disabled={!onGenerateAudio || isAudioLoading}
                            >
                                {isAudioLoading ? (
                                    <>
                                        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                                        生成中
                                    </>
                                ) : (
                                    <>
                                        <Mic className="h-3 w-3 mr-1" />
                                        生成旁白
                                    </>
                                )}
                            </Button>
                        )}

                        {/* Video Control */}
                        {panel.videoUrl ? (
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs px-2 flex-1"
                                onClick={() => window.open(panel.videoUrl!, '_blank')}
                            >
                                <FileVideo className="h-3 w-3 mr-1 text-purple-500" />
                                观看动画
                            </Button>
                        ) : (
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs px-2 flex-1"
                                onClick={handleGenerateVideo}
                                disabled={!onGenerateVideo || isVideoLoading}
                            >
                                {isVideoLoading ? (
                                    <>
                                        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                                        生成中
                                    </>
                                ) : (
                                    <>
                                        <VideoIcon className="h-3 w-3 mr-1" />
                                        生成动画
                                    </>
                                )}
                            </Button>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
