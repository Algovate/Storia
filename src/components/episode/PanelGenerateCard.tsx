"use client";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { Button, Card, CardContent, Badge } from "@/components/ui";
import { Loader2, Wand2, RotateCcw, CheckCircle, XCircle, Clock, Mic, Video as VideoIcon, Play, Pause, FileVideo } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { Panel } from "@/types/episode";
import { resolvePanelAudioUrl } from "@/lib/panels/audioUtils";

interface PanelGenerateCardProps {
    panel: Panel;
    isGenerating: boolean;
    isRegenerating: boolean;
    onRegenerate: () => void;
    onGenerateAudio?: () => Promise<void>;
    onGenerateVideo?: () => Promise<void>;
    priority?: boolean; // Add priority for LCP optimization
}

export function PanelGenerateCard({
    panel,
    isGenerating,
    isRegenerating,
    onRegenerate,
    onGenerateAudio,
    onGenerateVideo,
    priority = false,
}: PanelGenerateCardProps) {
    const hasImage = !!panel.imageUrl;
    // Display image URL
    const displayImageUrl = panel.imageUrl;
    // Always show dialogue text below image
    const shouldShowDialogueText = !!panel.dialogue;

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
                        <Image
                            src={displayImageUrl}
                            alt={`Panel ${panel.order + 1}`}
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
                                    分镜 {panel.order + 1}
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
                    {panel.order + 1}
                </div>

                {/* Status icon */}
                {hasImage && <PanelStatusBadge status={panel.status} />}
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
                    <PanelMediaControls
                        panel={panel}
                        onGenerateAudio={onGenerateAudio}
                        onGenerateVideo={onGenerateVideo}
                    />
                )}
            </CardContent>
        </Card>
    );
}

function PanelStatusBadge({ status }: { status: string }) {
    if (status === "APPROVED") {
        return (
            <div className="absolute top-3 right-3 h-7 w-7 rounded-lg bg-green-500 flex items-center justify-center shadow-lg">
                <CheckCircle className="h-4 w-4 text-white" />
            </div>
        );
    }
    if (status === "REJECTED") {
        return (
            <div className="absolute top-3 right-3 h-7 w-7 rounded-lg bg-red-500 flex items-center justify-center shadow-lg">
                <XCircle className="h-4 w-4 text-white" />
            </div>
        );
    }
    if (status === "FAILED") {
        return (
            <div className="absolute top-3 right-3 h-7 w-7 rounded-lg bg-red-600 flex items-center justify-center shadow-lg">
                <XCircle className="h-4 w-4 text-white" />
            </div>
        );
    }
    // Default / PENDING
    return (
        <div className="absolute top-3 right-3 h-7 w-7 rounded-lg bg-blue-500 flex items-center justify-center shadow-lg">
            <CheckCircle className="h-4 w-4 text-white" />
        </div>
    );
}

interface PanelMediaControlsProps {
    panel: Panel;
    onGenerateAudio?: () => Promise<void>;
    onGenerateVideo?: () => Promise<void>;
}

function PanelMediaControls({ panel, onGenerateAudio, onGenerateVideo }: PanelMediaControlsProps) {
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
    const resolvedAudioUrl = resolvePanelAudioUrl(panel);

    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.pause();
            setIsPlaying(false);
            audioRef.current = null;
        }
    }, [resolvedAudioUrl]);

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
        if (!resolvedAudioUrl) return;

        if (isPlaying) {
            audioRef.current?.pause();
            setIsPlaying(false);
        } else {
            if (!audioRef.current) {
                audioRef.current = new Audio(resolvedAudioUrl);
                audioRef.current.onended = () => setIsPlaying(false);
                audioRef.current.onerror = () => setIsPlaying(false);
            }
            audioRef.current.play().catch(() => setIsPlaying(false));
            setIsPlaying(true);
        }
    };

    return (
        <div className="flex items-center gap-2 pt-2 border-t mt-2">
            {/* Audio Control */}
            {resolvedAudioUrl ? (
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
                            播放配音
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
                            生成配音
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
    );
}
