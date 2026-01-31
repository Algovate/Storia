"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Image from "next/image";
import {
    List,
    Columns,
    Clock,
    Heart,
    HeartOff,
    CheckCircle2,
    Trash2,
    Play,
    Loader2,
    Star,
    Video,
} from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { Button, Badge, Card, CardContent } from "@/components/ui";
import { VideoFrameTimeline } from "@/components/video/VideoFrameTimeline";
import type { VideoArtifactType } from "@prisma/client";

export type VideoResourceType = "panel" | "episode";
export type VideoViewMode = "list" | "compare" | "timeline";

interface VideoArtifact {
    id: string;
    artifactType: VideoArtifactType;
    videoUrl: string | null;
    aiVideoUrl: string | null;
    thumbnailUrl: string | null;
    prompt: string | null;
    model: string | null;
    duration: number | null;
    metadata: string | null;
    isActive: boolean;
    isFavorite: boolean;
    batchId: string | null;
    generationIndex: number | null;
    createdAt: Date;
}

interface VideoArtifactHistoryViewerProps {
    resourceType: VideoResourceType;
    resourceId: string;
    artifactType?: VideoArtifactType;
    defaultViewMode?: VideoViewMode;
    onSelect?: (artifact: VideoArtifact) => Promise<void>;
    onDelete?: (artifact: VideoArtifact) => Promise<void>;
    onRestore?: (artifact: VideoArtifact) => Promise<void>;
}

// Constants
const THUMBNAIL_DIMENSIONS = { width: 128, height: 80 } as const;
const MIN_COMPARE_ITEMS = 2;
const MAX_COMPARE_ITEMS = 4;

// Utility functions
const formatDuration = (seconds: number | null): string => {
    if (!seconds) return "未知";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
};

const getVideoUrl = (artifact: VideoArtifact): string | null => {
    return artifact.videoUrl || artifact.aiVideoUrl;
};

// Shared Components
interface VideoThumbnailProps {
    thumbnailUrl: string | null;
    videoId: string;
    size?: "small" | "large";
    showPlayButton?: boolean;
    onPlay?: () => void;
}

function VideoThumbnail({
    thumbnailUrl,
    videoId,
    size = "small",
    showPlayButton = false,
    onPlay,
}: VideoThumbnailProps) {
    const dimensions = size === "small" ? THUMBNAIL_DIMENSIONS : undefined;
    const containerClass = size === "small"
        ? "relative w-32 h-20 rounded overflow-hidden border shrink-0 bg-muted flex items-center justify-center"
        : "relative aspect-video bg-muted flex items-center justify-center";

    return (
        <div className={containerClass}>
            {thumbnailUrl ? (
                dimensions ? (
                    <Image
                        src={thumbnailUrl}
                        alt={`Video ${videoId}`}
                        width={dimensions.width}
                        height={dimensions.height}
                        className="w-full h-full object-cover"
                        unoptimized
                    />
                ) : (
                    <Image
                        src={thumbnailUrl}
                        alt={`Video ${videoId}`}
                        fill
                        className="object-cover"
                        unoptimized
                    />
                )
            ) : (
                <Video className={size === "small" ? "h-8 w-8" : "h-12 w-12"} />
            )}
            {showPlayButton && onPlay && (
                <Button
                    variant="ghost"
                    size="sm"
                    className="absolute inset-0 w-full h-full bg-black/50 hover:bg-black/70 text-white"
                    onClick={(e) => {
                        e.stopPropagation();
                        onPlay();
                    }}
                >
                    <Play className={size === "small" ? "h-6 w-6" : "h-8 w-8"} />
                </Button>
            )}
        </div>
    );
}

interface ArtifactBadgesProps {
    artifact: VideoArtifact;
    formatDuration: (seconds: number | null) => string;
}

function ArtifactBadges({ artifact, formatDuration }: ArtifactBadgesProps) {
    return (
        <>
            {artifact.isActive && (
                <Badge variant="default" className="text-xs">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    活动
                </Badge>
            )}
            {artifact.isFavorite && (
                <Badge variant="secondary" className="text-xs">
                    <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                </Badge>
            )}
            {artifact.artifactType === "AI_VIDEO" && (
                <Badge variant="outline" className="text-xs">
                    AI视频
                </Badge>
            )}
            {artifact.batchId && (
                <Badge variant="outline" className="text-xs">
                    批次 #{artifact.generationIndex || "?"}
                </Badge>
            )}
            {artifact.duration && (
                <Badge variant="outline" className="text-xs">
                    {formatDuration(artifact.duration)}
                </Badge>
            )}
        </>
    );
}

// Custom hook for API operations
function useVideoArtifactAPI(
    resourceType: VideoResourceType,
    resourceId: string,
    artifactType?: VideoArtifactType,
    filterFavorite?: boolean | null
) {
    const [artifacts, setArtifacts] = useState<VideoArtifact[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchHistory = useCallback(async () => {
        setIsLoading(true);
        try {
            const params = new URLSearchParams({
                ...(artifactType && { artifactType }),
                ...(filterFavorite !== null && { favorite: String(filterFavorite) }),
            });

            const response = await fetch(
                `/api/artifacts/videos/history/${resourceType}/${resourceId}?${params.toString()}`
            );

            if (response.ok) {
                const data = await response.json();
                setArtifacts(data.artifacts || []);
            }
        } catch (error) {
            console.error("Error fetching video artifact history:", error);
        } finally {
            setIsLoading(false);
        }
    }, [resourceType, resourceId, artifactType, filterFavorite]);

    useEffect(() => {
        fetchHistory();
    }, [fetchHistory]);

    const updateArtifact = useCallback(async (
        artifactId: string,
        endpoint: string,
        method: "POST" | "DELETE" = "POST",
        body?: unknown
    ) => {
        try {
            const options: RequestInit = {
                method,
                headers: body ? { "Content-Type": "application/json" } : undefined,
                body: body ? JSON.stringify(body) : undefined,
            };
            await fetch(`/api/artifacts/videos/history/artifact/${artifactId}${endpoint}`, options);
            await fetchHistory();
        } catch (error) {
            console.error(`Error ${method === "DELETE" ? "deleting" : "updating"} artifact:`, error);
            throw error;
        }
    }, [fetchHistory]);

    return {
        artifacts,
        isLoading,
        refetch: fetchHistory,
        updateArtifact,
    };
}

// Main Component
export function VideoArtifactHistoryViewer({
    resourceType,
    resourceId,
    artifactType,
    defaultViewMode = "list",
    onSelect,
    onDelete,
    onRestore,
}: VideoArtifactHistoryViewerProps) {
    const [viewMode, setViewMode] = useState<VideoViewMode>(defaultViewMode);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [filterFavorite, setFilterFavorite] = useState<boolean | null>(null);
    const [playingId, setPlayingId] = useState<string | null>(null);
    const [actioningId, setActioningId] = useState<string | null>(null);

    const { artifacts, isLoading, refetch, updateArtifact } = useVideoArtifactAPI(
        resourceType,
        resourceId,
        artifactType,
        filterFavorite
    );

    const handleToggleSelect = useCallback((artifact: VideoArtifact) => {
        setSelectedIds((prev) => {
            const newSelected = new Set(prev);
            if (newSelected.has(artifact.id)) {
                newSelected.delete(artifact.id);
            } else {
                newSelected.add(artifact.id);
            }
            return newSelected;
        });
    }, []);

    const handleSetActive = useCallback(async (artifact: VideoArtifact) => {
        if (!onSelect) return;
        setActioningId(artifact.id);
        try {
            await updateArtifact(artifact.id, "/set-active");
            await onSelect(artifact);
        } catch (error) {
            // Error already logged in updateArtifact
        } finally {
            setActioningId(null);
        }
    }, [onSelect, updateArtifact]);

    const handleToggleFavorite = useCallback(async (artifact: VideoArtifact) => {
        setActioningId(artifact.id);
        try {
            await updateArtifact(
                artifact.id,
                "/favorite",
                "POST",
                { isFavorite: !artifact.isFavorite }
            );
        } catch (error) {
            // Error already logged in updateArtifact
        } finally {
            setActioningId(null);
        }
    }, [updateArtifact]);

    const handleDelete = useCallback(async (artifact: VideoArtifact) => {
        if (!onDelete) return;
        if (!confirm(`确定要删除这个历史版本吗？${artifact.isActive ? "\n注意：这是当前活动版本。" : ""}`)) {
            return;
        }
        setActioningId(artifact.id);
        try {
            await updateArtifact(artifact.id, "", "DELETE");
            await onDelete(artifact);
        } catch (error) {
            // Error already logged in updateArtifact
        } finally {
            setActioningId(null);
        }
    }, [onDelete, updateArtifact]);

    const handleRestore = useCallback(async (artifact: VideoArtifact) => {
        if (!onRestore) return;
        setActioningId(artifact.id);
        try {
            await updateArtifact(artifact.id, "?action=restore");
            await onRestore(artifact);
        } catch (error) {
            // Error already logged in updateArtifact
        } finally {
            setActioningId(null);
        }
    }, [onRestore, updateArtifact]);

    const selectedArtifacts = useMemo(
        () => artifacts.filter((a) => selectedIds.has(a.id)),
        [artifacts, selectedIds]
    );

    const canCompare = selectedIds.size >= MIN_COMPARE_ITEMS && selectedIds.size <= MAX_COMPARE_ITEMS;

    if (isLoading) {
        return (
            <div className="flex items-center justify-center p-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (artifacts.length === 0) {
        return (
            <div className="text-center p-8 text-muted-foreground">
                <p>暂无历史记录</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Toolbar */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                    <Button
                        variant={viewMode === "list" ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setViewMode("list")}
                    >
                        <List className="h-4 w-4 mr-1" />
                        列表
                    </Button>
                    <Button
                        variant={viewMode === "compare" ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setViewMode("compare")}
                        disabled={!canCompare}
                    >
                        <Columns className="h-4 w-4 mr-1" />
                        对比 ({selectedIds.size})
                    </Button>
                    <Button
                        variant={viewMode === "timeline" ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setViewMode("timeline")}
                    >
                        <Clock className="h-4 w-4 mr-1" />
                        时间线
                    </Button>
                </div>

                <div className="flex items-center gap-2">
                    <Button
                        variant={filterFavorite === true ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setFilterFavorite(filterFavorite === true ? null : true)}
                    >
                        <Star className="h-4 w-4 mr-1" />
                        收藏
                    </Button>
                </div>
            </div>

            {/* Content */}
            {viewMode === "list" && (
                <div className="space-y-2">
                    {artifacts.map((artifact) => (
                        <VideoArtifactListItem
                            key={artifact.id}
                            artifact={artifact}
                            isSelected={selectedIds.has(artifact.id)}
                            onToggleSelect={() => handleToggleSelect(artifact)}
                            onSetActive={() => handleSetActive(artifact)}
                            onToggleFavorite={() => handleToggleFavorite(artifact)}
                            onDelete={() => handleDelete(artifact)}
                            onRestore={() => handleRestore(artifact)}
                            onPlay={() => setPlayingId(artifact.id)}
                            actioningId={actioningId}
                            formatDuration={formatDuration}
                        />
                    ))}
                </div>
            )}

            {viewMode === "compare" && canCompare && (
                <VideoCompareView
                    artifacts={selectedArtifacts}
                    onSetActive={handleSetActive}
                    actioningId={actioningId}
                    formatDuration={formatDuration}
                />
            )}

            {viewMode === "timeline" && (
                <VideoTimelineView
                    artifacts={artifacts}
                    formatDuration={formatDuration}
                />
            )}
        </div>
    );
}

// Video Artifact List Item Component
interface VideoArtifactListItemProps {
    artifact: VideoArtifact;
    isSelected: boolean;
    onToggleSelect: () => void;
    onSetActive: () => void;
    onToggleFavorite: () => void;
    onDelete: () => void;
    onRestore: () => void;
    onPlay: () => void;
    actioningId: string | null;
    formatDuration: (seconds: number | null) => string;
}

function VideoArtifactListItem({
    artifact,
    isSelected,
    onToggleSelect,
    onSetActive,
    onToggleFavorite,
    onDelete,
    onPlay,
    actioningId,
    formatDuration,
}: VideoArtifactListItemProps) {
    const videoUrl = getVideoUrl(artifact);
    const isActioning = actioningId === artifact.id;

    return (
        <Card
            className={cn(
                "cursor-pointer transition-all",
                isSelected && "ring-2 ring-primary",
                artifact.isActive && "border-primary"
            )}
            onClick={onToggleSelect}
        >
            <CardContent className="p-3">
                <div className="flex gap-3">
                    <VideoThumbnail
                        thumbnailUrl={artifact.thumbnailUrl}
                        videoId={artifact.id}
                        size="small"
                        showPlayButton={!!videoUrl}
                        onPlay={onPlay}
                    />

                    {/* Content */}
                    <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                            <ArtifactBadges artifact={artifact} formatDuration={formatDuration} />
                            <span className="text-xs text-muted-foreground ml-auto">
                                {new Date(artifact.createdAt).toLocaleString()}
                            </span>
                        </div>
                        {artifact.prompt && (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                                {artifact.prompt}
                            </p>
                        )}
                        {artifact.model && (
                            <p className="text-xs text-muted-foreground">
                                模型: {artifact.model}
                            </p>
                        )}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col gap-1 shrink-0">
                        <Button
                            variant={artifact.isActive ? "default" : "outline"}
                            size="sm"
                            className="h-7 text-xs"
                            onClick={(e) => {
                                e.stopPropagation();
                                onSetActive();
                            }}
                            disabled={artifact.isActive || isActioning}
                        >
                            {isActioning ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                            ) : artifact.isActive ? (
                                "已使用"
                            ) : (
                                "使用"
                            )}
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0"
                            onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite();
                            }}
                            disabled={isActioning}
                        >
                            {isActioning ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                            ) : artifact.isFavorite ? (
                                <Heart className="h-3 w-3 fill-red-500 text-red-500" />
                            ) : (
                                <HeartOff className="h-3 w-3" />
                            )}
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-destructive"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete();
                            }}
                            disabled={isActioning}
                        >
                            {isActioning ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                                <Trash2 className="h-3 w-3" />
                            )}
                        </Button>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

// Video Compare View Component
interface VideoCompareViewProps {
    artifacts: VideoArtifact[];
    onSetActive: (artifact: VideoArtifact) => void;
    actioningId: string | null;
    formatDuration: (seconds: number | null) => string;
}

function VideoCompareView({
    artifacts,
    onSetActive,
    actioningId,
    formatDuration,
}: VideoCompareViewProps) {
    const gridCols = artifacts.length === 2 ? "grid-cols-2" : "grid-cols-4";

    return (
        <div className={cn("grid gap-4", gridCols)}>
            {artifacts.map((artifact) => {
                const videoUrl = getVideoUrl(artifact);
                const isActioning = actioningId === artifact.id;

                return (
                    <Card key={artifact.id} className={artifact.isActive ? "border-primary" : ""}>
                        <CardContent className="p-0">
                            <div className="relative">
                                <VideoThumbnail
                                    thumbnailUrl={artifact.thumbnailUrl}
                                    videoId={artifact.id}
                                    size="large"
                                    showPlayButton={!!videoUrl}
                                />
                                {artifact.isActive && (
                                    <div className="absolute top-2 left-2 z-10">
                                        <Badge variant="default" className="text-xs">
                                            活动
                                        </Badge>
                                    </div>
                                )}
                                {artifact.duration && (
                                    <div className="absolute bottom-2 right-2 z-10">
                                        <Badge variant="secondary" className="text-xs">
                                            {formatDuration(artifact.duration)}
                                        </Badge>
                                    </div>
                                )}
                            </div>
                            <div className="p-2">
                                <Button
                                    variant={artifact.isActive ? "default" : "outline"}
                                    size="sm"
                                    className="w-full text-xs"
                                    onClick={() => onSetActive(artifact)}
                                    disabled={artifact.isActive || isActioning}
                                >
                                    {isActioning ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : artifact.isActive ? (
                                        "已使用"
                                    ) : (
                                        "使用此版本"
                                    )}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );
}

// Video Timeline View Component
interface VideoTimelineViewProps {
    artifacts: VideoArtifact[];
    formatDuration: (seconds: number | null) => string;
}

function VideoTimelineView({ artifacts, formatDuration }: VideoTimelineViewProps) {
    const sorted = useMemo(
        () => [...artifacts].sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        ),
        [artifacts]
    );

    return (
        <div className="space-y-4">
            {sorted.map((artifact) => (
                <div key={artifact.id} className="flex gap-4">
                    <div className="flex flex-col items-center">
                        <div className="w-3 h-3 rounded-full bg-primary" />
                        <div className="w-0.5 h-full bg-border" />
                    </div>
                    <div className="flex-1 pb-4">
                        <div className="flex gap-3">
                            <VideoThumbnail
                                thumbnailUrl={artifact.thumbnailUrl}
                                videoId={artifact.id}
                                size="small"
                            />
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="text-sm font-medium">
                                        {new Date(artifact.createdAt).toLocaleString()}
                                    </span>
                                    <ArtifactBadges artifact={artifact} formatDuration={formatDuration} />
                                </div>
                                {artifact.prompt && (
                                    <p className="text-xs text-muted-foreground line-clamp-2">
                                        {artifact.prompt}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Frame Timeline */}
                        <div className="mt-2">
                            <VideoFrameTimeline
                                videoUrl={getVideoUrl(artifact)}
                                frameCount={8}
                                height={60}
                                frameWidth={100}
                                className="bg-background/50 border-none"
                            />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
