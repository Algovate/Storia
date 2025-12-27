"use client";

import { useState } from "react";
import { Button, Badge } from "@/components/ui";
import {
    Download, Package, Film, Music, FileText, Loader2,
    ChevronDown, ChevronUp, Smartphone, ExternalLink
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ASPECT_RATIOS, type AspectRatioValue } from "@/lib/constants";

interface QuickExportBarProps {
    panelCount: number;
    panelsWithAudio: number;
    panelsWithVideo: number;
    hasFullMovie: boolean;
    fullMovieUrl?: string | null;
    comicMode?: string;
    onExport: (format: string, options?: { version?: string; width?: number; height?: number }) => Promise<void>;
    className?: string;
}

export function QuickExportBar({
    panelCount,
    panelsWithAudio,
    panelsWithVideo,
    hasFullMovie,
    fullMovieUrl,
    comicMode,
    onExport,
    className,
}: QuickExportBarProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [exportingItem, setExportingItem] = useState<string | null>(null);
    const [selectedVersion, setSelectedVersion] = useState<"clean" | "comic">("clean");
    const [selectedResolution, setSelectedResolution] = useState<AspectRatioValue>("16:9");

    const isActionMode = comicMode === "action";

    async function handleExport(format: string, itemKey: string) {
        setExportingItem(itemKey);
        try {
            const resolution = ASPECT_RATIOS.find(r => r.value === selectedResolution) || ASPECT_RATIOS[0];
            await onExport(format, {
                version: selectedVersion,
                width: resolution.width,
                height: resolution.height
            });
        } finally {
            setExportingItem(null);
        }
    }

    return (
        <div className={cn("border-t bg-background/95 backdrop-blur-sm", className)}>
            {/* Collapsed bar */}
            <div className="flex items-center justify-between px-4 py-2">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => setIsExpanded(!isExpanded)}
                        className="flex items-center gap-2 text-sm font-medium hover:text-primary transition-colors"
                    >
                        <Download className="h-4 w-4" />
                        快速导出
                        {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                            <ChevronUp className="h-3.5 w-3.5" />
                        )}
                    </button>

                    {/* Stats badges */}
                    <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="outline" className="gap-1">
                            <Package className="h-3 w-3" />
                            {panelCount} 图
                        </Badge>
                        <Badge variant="outline" className="gap-1">
                            <Music className="h-3 w-3" />
                            {panelsWithAudio} 音
                        </Badge>
                        <Badge variant="outline" className="gap-1">
                            <Film className="h-3 w-3" />
                            {panelsWithVideo} 视
                        </Badge>
                    </div>
                </div>

                {/* Quick export buttons */}
                <div className="flex items-center gap-2">
                    {hasFullMovie && fullMovieUrl ? (
                        <Button
                            size="sm"
                            onClick={() => {
                                if (fullMovieUrl) {
                                    window.location.href = fullMovieUrl;
                                }
                            }}
                            className="gap-1.5"
                        >
                            <Film className="h-3.5 w-3.5" />
                            下载影片
                        </Button>
                    ) : panelsWithVideo > 0 ? (
                        <Button
                            size="sm"
                            onClick={() => handleExport("video-full", "video-full")}
                            disabled={exportingItem === "video-full"}
                            className="gap-1.5"
                        >
                            {exportingItem === "video-full" ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Film className="h-3.5 w-3.5" />
                            )}
                            合成影片
                        </Button>
                    ) : null}

                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleExport("png", "png")}
                        disabled={exportingItem === "png" || panelCount === 0}
                        className="gap-1.5"
                    >
                        {exportingItem === "png" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                            <Package className="h-3.5 w-3.5" />
                        )}
                        结构导出
                    </Button>
                </div>
            </div>

            {/* Expanded panel */}
            {isExpanded && (
                <div className="px-4 pb-3 pt-1 border-t bg-muted/30">
                    <div className="flex flex-wrap items-center gap-4">
                        {/* Settings */}
                        <div className="flex items-center gap-3">
                            {isActionMode && (
                                <div className="flex bg-muted/50 rounded-lg p-0.5">
                                    {[
                                        { key: "clean", label: "纯净版" },
                                        { key: "comic", label: "含字幕" }
                                    ].map((opt) => (
                                        <button
                                            key={opt.key}
                                            onClick={() => setSelectedVersion(opt.key as "comic" | "clean")}
                                            className={cn(
                                                "px-2.5 py-1 text-xs font-medium rounded-md transition-all",
                                                selectedVersion === opt.key
                                                    ? "bg-background shadow-sm text-foreground"
                                                    : "text-muted-foreground hover:text-foreground"
                                            )}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            )}

                            <select
                                value={selectedResolution}
                                onChange={(e) => setSelectedResolution(e.target.value as AspectRatioValue)}
                                className="h-7 text-xs bg-background border border-input rounded-md px-2"
                            >
                                {ASPECT_RATIOS.map((ratio) => (
                                    <option key={ratio.value} value={ratio.value}>
                                        {ratio.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Export buttons */}
                        <div className="flex items-center gap-2">
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleExport("webtoon", "webtoon")}
                                disabled={exportingItem === "webtoon" || panelCount === 0}
                                className="gap-1.5 h-7 text-xs"
                            >
                                {exportingItem === "webtoon" ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                    <Smartphone className="h-3 w-3" />
                                )}
                                Webtoon
                                <ExternalLink className="h-2.5 w-2.5 opacity-50" />
                            </Button>

                            {panelsWithAudio > 0 && (
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleExport("audio-zip", "audio-zip")}
                                    disabled={exportingItem === "audio-zip"}
                                    className="gap-1.5 h-7 text-xs"
                                >
                                    {exportingItem === "audio-zip" ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                        <Music className="h-3 w-3" />
                                    )}
                                    音频包
                                </Button>
                            )}

                            {panelsWithVideo > 0 && (
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleExport("video-zip", "video-zip")}
                                    disabled={exportingItem === "video-zip"}
                                    className="gap-1.5 h-7 text-xs"
                                >
                                    {exportingItem === "video-zip" ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                        <Film className="h-3 w-3" />
                                    )}
                                    视频包
                                </Button>
                            )}

                            {hasFullMovie && fullMovieUrl && (
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                        const srtUrl = fullMovieUrl.replace('_full_movie.mp4', '_subtitles.srt');
                                        window.location.href = srtUrl;
                                    }}
                                    className="gap-1.5 h-7 text-xs"
                                >
                                    <FileText className="h-3 w-3" />
                                    SRT字幕
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
