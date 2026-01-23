"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import {
    Grid3x3,
    List,
    Columns,
    Clock,
    Heart,
    HeartOff,
    CheckCircle2,
    Trash2,
    RotateCcw,
    Loader2,
    Star,
} from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { Button, Badge, Card, CardContent } from "@/components/ui";
import type { ImageArtifactType } from "@prisma/client";

export type ResourceType = "character" | "location" | "item" | "panel" | "scene" | "episode" | "series";
export type ViewMode = "grid" | "list" | "compare" | "timeline";

interface ImageArtifact {
    id: string;
    artifactType: ImageArtifactType;
    imageUrl: string;
    thumbnailUrl: string | null;
    prompt: string | null;
    model: string | null;
    metadata: string | null;
    isActive: boolean;
    isFavorite: boolean;
    batchId: string | null;
    generationIndex: number | null;
    createdAt: Date;
}

interface ImageArtifactHistoryViewerProps {
    resourceType: ResourceType;
    resourceId: string;
    artifactType?: ImageArtifactType;
    defaultViewMode?: ViewMode;
    onSelect?: (artifact: ImageArtifact) => Promise<void>;
    onDelete?: (artifact: ImageArtifact) => Promise<void>;
    onRestore?: (artifact: ImageArtifact) => Promise<void>;
    showBatchView?: boolean; // Show batch grouping if available
}

export function ImageArtifactHistoryViewer({
    resourceType,
    resourceId,
    artifactType,
    defaultViewMode = "grid",
    onSelect,
    onDelete,
    onRestore,
    showBatchView = false,
}: ImageArtifactHistoryViewerProps) {
    const [artifacts, setArtifacts] = useState<ImageArtifact[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [viewMode, setViewMode] = useState<ViewMode>(defaultViewMode);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [filterFavorite, setFilterFavorite] = useState<boolean | null>(null);
    const [batchId, setBatchId] = useState<string | null>(null);
    const [actioningId, setActioningId] = useState<string | null>(null);

    const fetchHistory = useCallback(async () => {
        setIsLoading(true);
        try {
            const params = new URLSearchParams({
                ...(artifactType && { artifactType }),
                ...(filterFavorite !== null && { favorite: String(filterFavorite) }),
                ...(batchId && { batchId }),
            });

            const response = await fetch(
                `/api/artifacts/images/history/${resourceType}/${resourceId}?${params.toString()}`
            );

            if (response.ok) {
                const data = await response.json();
                setArtifacts(data.artifacts || []);
            }
        } catch (error) {
            console.error("Error fetching image artifact history:", error);
        } finally {
            setIsLoading(false);
        }
    }, [resourceType, resourceId, artifactType, filterFavorite, batchId]);

    useEffect(() => {
        fetchHistory();
    }, [fetchHistory]);

    const handleToggleSelect = (artifact: ImageArtifact) => {
        const newSelected = new Set(selectedIds);
        if (newSelected.has(artifact.id)) {
            newSelected.delete(artifact.id);
        } else {
            newSelected.add(artifact.id);
        }
        setSelectedIds(newSelected);
    };

    const handleSetActive = async (artifact: ImageArtifact) => {
        if (!onSelect) return;
        setActioningId(artifact.id);
        try {
            await fetch(`/api/artifacts/images/history/artifact/${artifact.id}/set-active`, {
                method: "POST",
            });
            await onSelect(artifact);
            await fetchHistory();
        } catch (error) {
            console.error("Error setting active:", error);
        } finally {
            setActioningId(null);
        }
    };

    const handleToggleFavorite = async (artifact: ImageArtifact) => {
        setActioningId(artifact.id);
        try {
            await fetch(`/api/artifacts/images/history/artifact/${artifact.id}/favorite`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isFavorite: !artifact.isFavorite }),
            });
            await fetchHistory();
        } catch (error) {
            console.error("Error toggling favorite:", error);
        } finally {
            setActioningId(null);
        }
    };

    const handleDelete = async (artifact: ImageArtifact) => {
        if (!onDelete) return;
        if (!confirm(`确定要删除这个历史版本吗？${artifact.isActive ? "\n注意：这是当前活动版本。" : ""}`)) {
            return;
        }
        setActioningId(artifact.id);
        try {
            await fetch(`/api/artifacts/images/history/artifact/${artifact.id}`, {
                method: "DELETE",
            });
            await onDelete(artifact);
            await fetchHistory();
        } catch (error) {
            console.error("Error deleting artifact:", error);
        } finally {
            setActioningId(null);
        }
    };

    const handleRestore = async (artifact: ImageArtifact) => {
        if (!onRestore) return;
        setActioningId(artifact.id);
        try {
            await fetch(`/api/artifacts/images/history/artifact/${artifact.id}?action=restore`, {
                method: "POST",
            });
            await onRestore(artifact);
            await fetchHistory();
        } catch (error) {
            console.error("Error restoring artifact:", error);
        } finally {
            setActioningId(null);
        }
    };

    // Group by batch if showBatchView is enabled
    const groupedByBatch = showBatchView && batchId === null
        ? artifacts.reduce((acc, artifact) => {
              const key = artifact.batchId || "single";
              if (!acc[key]) acc[key] = [];
              acc[key].push(artifact);
              return acc;
          }, {} as Record<string, ImageArtifact[]>)
        : null;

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
                        variant={viewMode === "grid" ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setViewMode("grid")}
                    >
                        <Grid3x3 className="h-4 w-4 mr-1" />
                        网格
                    </Button>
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
                        disabled={selectedIds.size < 2 || selectedIds.size > 4}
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
            {viewMode === "grid" && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {artifacts.map((artifact) => (
                        <ArtifactCard
                            key={artifact.id}
                            artifact={artifact}
                            isSelected={selectedIds.has(artifact.id)}
                            onToggleSelect={() => handleToggleSelect(artifact)}
                            onSetActive={() => handleSetActive(artifact)}
                            onToggleFavorite={() => handleToggleFavorite(artifact)}
                            onDelete={() => handleDelete(artifact)}
                            onRestore={() => handleRestore(artifact)}
                            actioningId={actioningId}
                        />
                    ))}
                </div>
            )}

            {viewMode === "list" && (
                <div className="space-y-2">
                    {artifacts.map((artifact) => (
                        <ArtifactListItem
                            key={artifact.id}
                            artifact={artifact}
                            isSelected={selectedIds.has(artifact.id)}
                            onToggleSelect={() => handleToggleSelect(artifact)}
                            onSetActive={() => handleSetActive(artifact)}
                            onToggleFavorite={() => handleToggleFavorite(artifact)}
                            onDelete={() => handleDelete(artifact)}
                            onRestore={() => handleRestore(artifact)}
                            actioningId={actioningId}
                        />
                    ))}
                </div>
            )}

            {viewMode === "compare" && selectedIds.size >= 2 && (
                <CompareView
                    artifacts={artifacts.filter((a) => selectedIds.has(a.id))}
                    onSetActive={handleSetActive}
                    actioningId={actioningId}
                />
            )}

            {viewMode === "timeline" && (
                <TimelineView artifacts={artifacts} />
            )}
        </div>
    );
}

// Artifact Card Component
function ArtifactCard({
    artifact,
    isSelected,
    onToggleSelect,
    onSetActive,
    onToggleFavorite,
    onDelete,
    onRestore,
    actioningId,
}: {
    artifact: ImageArtifact;
    isSelected: boolean;
    onToggleSelect: () => void;
    onSetActive: () => void;
    onToggleFavorite: () => void;
    onDelete: () => void;
    onRestore: () => void;
    actioningId: string | null;
}) {
    const imageUrl = artifact.thumbnailUrl || artifact.imageUrl;

    return (
        <Card
            className={cn(
                "relative cursor-pointer transition-all",
                isSelected && "ring-2 ring-primary",
                artifact.isActive && "border-primary"
            )}
            onClick={onToggleSelect}
        >
            <CardContent className="p-0">
                <div className="relative aspect-square">
                    <Image
                        src={imageUrl}
                        alt={`Artifact ${artifact.id}`}
                        fill
                        className="object-cover rounded-t-lg"
                        sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    />
                    {artifact.isActive && (
                        <div className="absolute top-2 left-2">
                            <Badge variant="default" className="text-xs">
                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                活动
                            </Badge>
                        </div>
                    )}
                    {artifact.isFavorite && (
                        <div className="absolute top-2 right-2">
                            <Badge variant="secondary" className="text-xs">
                                <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                            </Badge>
                        </div>
                    )}
                </div>
                <div className="p-2 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                            {new Date(artifact.createdAt).toLocaleDateString()}
                        </span>
                        {artifact.batchId && (
                            <Badge variant="outline" className="text-xs">
                                #{artifact.generationIndex || "?"}
                            </Badge>
                        )}
                    </div>
                    <div className="flex gap-1">
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 text-xs flex-1"
                            onClick={(e) => {
                                e.stopPropagation();
                                onSetActive();
                            }}
                            disabled={artifact.isActive || actioningId === artifact.id}
                        >
                            {actioningId === artifact.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                                "使用"
                            )}
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite();
                            }}
                            disabled={actioningId === artifact.id}
                        >
                            {actioningId === artifact.id ? (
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
                            className="h-6 w-6 p-0 text-destructive"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete();
                            }}
                            disabled={actioningId === artifact.id}
                        >
                            {actioningId === artifact.id ? (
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

// Artifact List Item Component
function ArtifactListItem({
    artifact,
    isSelected,
    onToggleSelect,
    onSetActive,
    onToggleFavorite,
    onDelete,
    onRestore,
    actioningId,
}: {
    artifact: ImageArtifact;
    isSelected: boolean;
    onToggleSelect: () => void;
    onSetActive: () => void;
    onToggleFavorite: () => void;
    onDelete: () => void;
    onRestore: () => void;
    actioningId: string | null;
}) {
    const imageUrl = artifact.thumbnailUrl || artifact.imageUrl;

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
                    <div className="relative w-20 h-20 rounded overflow-hidden border shrink-0">
                        <Image
                            src={imageUrl}
                            alt={`Artifact ${artifact.id}`}
                            fill
                            className="object-cover"
                            sizes="80px"
                        />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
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
                            {artifact.batchId && (
                                <Badge variant="outline" className="text-xs">
                                    批次 #{artifact.generationIndex || "?"}
                                </Badge>
                            )}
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
                    <div className="flex flex-col gap-1 shrink-0">
                        <Button
                            variant={artifact.isActive ? "default" : "outline"}
                            size="sm"
                            className="h-7 text-xs"
                            onClick={(e) => {
                                e.stopPropagation();
                                onSetActive();
                            }}
                            disabled={artifact.isActive || actioningId === artifact.id}
                        >
                            {actioningId === artifact.id ? (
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
                            disabled={actioningId === artifact.id}
                        >
                            {actioningId === artifact.id ? (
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
                            disabled={actioningId === artifact.id}
                        >
                            {actioningId === artifact.id ? (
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

// Compare View Component
function CompareView({
    artifacts,
    onSetActive,
    actioningId,
}: {
    artifacts: ImageArtifact[];
    onSetActive: (artifact: ImageArtifact) => void;
    actioningId: string | null;
}) {
    return (
        <div className={cn("grid gap-4", artifacts.length === 2 ? "grid-cols-2" : "grid-cols-4")}>
            {artifacts.map((artifact) => {
                const imageUrl = artifact.thumbnailUrl || artifact.imageUrl;
                return (
                    <Card key={artifact.id} className={artifact.isActive ? "border-primary" : ""}>
                        <CardContent className="p-0">
                            <div className="relative aspect-square">
                                <Image
                                    src={imageUrl}
                                    alt={`Artifact ${artifact.id}`}
                                    fill
                                    className="object-cover rounded-t-lg"
                                    sizes="(max-width: 768px) 50vw, 25vw"
                                />
                                {artifact.isActive && (
                                    <div className="absolute top-2 left-2">
                                        <Badge variant="default" className="text-xs">
                                            活动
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
                                    disabled={artifact.isActive || actioningId === artifact.id}
                                >
                                    {actioningId === artifact.id ? (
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

// Timeline View Component
function TimelineView({ artifacts }: { artifacts: ImageArtifact[] }) {
    const sorted = [...artifacts].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    return (
        <div className="space-y-4">
            {sorted.map((artifact) => {
                const imageUrl = artifact.thumbnailUrl || artifact.imageUrl;
                return (
                    <div key={artifact.id} className="flex gap-4">
                        <div className="flex flex-col items-center">
                            <div className="w-3 h-3 rounded-full bg-primary" />
                            <div className="w-0.5 h-full bg-border" />
                        </div>
                        <div className="flex-1 pb-4">
                            <div className="flex gap-3">
                                <div className="relative w-24 h-24 rounded overflow-hidden border shrink-0">
                                    <Image
                                        src={imageUrl}
                                        alt={`Artifact ${artifact.id}`}
                                        fill
                                        className="object-cover"
                                        sizes="96px"
                                    />
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-sm font-medium">
                                            {new Date(artifact.createdAt).toLocaleString()}
                                        </span>
                                        {artifact.isActive && (
                                            <Badge variant="default" className="text-xs">
                                                活动
                                            </Badge>
                                        )}
                                        {artifact.isFavorite && (
                                            <Badge variant="secondary" className="text-xs">
                                                <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                                            </Badge>
                                        )}
                                    </div>
                                    {artifact.prompt && (
                                        <p className="text-xs text-muted-foreground line-clamp-2">
                                            {artifact.prompt}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
