"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import {
    Grid3x3,
    List as ListIcon,
    Columns,
    Clock,
    Heart,
    Trash2,
    Loader2,
    Check,
    CheckCircle2,
    Star
} from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { Button, Badge, Card, CardContent, Separator } from "@/components/ui";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui";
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
    const [filterFavorite, setFilterFavorite] = useState<boolean>(false);
    const [batchId, setBatchId] = useState<string | null>(null);
    const [actioningId, setActioningId] = useState<string | null>(null);

    const fetchHistory = useCallback(async () => {
        setIsLoading(true);
        try {
            const params = new URLSearchParams({
                ...(artifactType && { artifactType }),
                ...(filterFavorite && { favorite: "true" }),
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
            // Adjust selection behavior based on view mode if needed
            // For Compare mode, we might want to limit selection count, but keeping it flexible for now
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

    if (isLoading) {
        return (
            <div className="flex items-center justify-center p-8 min-h-[400px]">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (artifacts.length === 0 && !filterFavorite) {
        return (
            <div className="flex flex-col items-center justify-center p-8 min-h-[400px] text-muted-foreground gap-2">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-2">
                    <Grid3x3 className="h-6 w-6 opacity-50" />
                </div>
                <p>暂无历史记录</p>
            </div>
        );
    }

    return (
        <div className="w-full min-w-0 space-y-4">
            {/* Header / Toolbar */}
            <div className="flex items-center justify-between flex-wrap gap-2">
                <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
                    <TabsList>
                        <TabsTrigger value="grid" className="gap-2">
                            <Grid3x3 className="h-4 w-4" />
                            网格
                        </TabsTrigger>
                        <TabsTrigger value="list" className="gap-2">
                            <ListIcon className="h-4 w-4" />
                            列表
                        </TabsTrigger>
                        <TabsTrigger value="compare" className="gap-2" disabled={selectedIds.size < 2}>
                            <Columns className="h-4 w-4" />
                            对比 ({selectedIds.size})
                        </TabsTrigger>
                        <TabsTrigger value="timeline" className="gap-2">
                            <Clock className="h-4 w-4" />
                            时间线
                        </TabsTrigger>
                    </TabsList>
                </Tabs>

                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFilterFavorite(!filterFavorite)}
                    className={cn(
                        "gap-2 transition-colors",
                        filterFavorite ? "text-yellow-500 hover:text-yellow-600 hover:bg-yellow-50" : "text-muted-foreground"
                    )}
                >
                    <Heart className={cn("h-4 w-4", filterFavorite && "fill-current")} />
                    收藏
                </Button>
            </div>

            {/* Content Area */}
            <div className="w-full min-w-0">
                {artifacts.length === 0 && filterFavorite ? (
                    <div className="flex flex-col items-center justify-center p-12 text-muted-foreground">
                        <p>没有找到收藏的记录</p>
                        <Button variant="link" onClick={() => setFilterFavorite(false)}>显示所有</Button>
                    </div>
                ) : (
                    <>
                        {viewMode === "grid" && (
                            <div className="w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                                {artifacts.map((artifact) => (
                                    <ArtifactCard
                                        key={artifact.id}
                                        artifact={artifact}
                                        isSelected={selectedIds.has(artifact.id)}
                                        onToggleSelect={() => handleToggleSelect(artifact)}
                                        onSetActive={() => handleSetActive(artifact)}
                                        onToggleFavorite={() => handleToggleFavorite(artifact)}
                                        onDelete={() => handleDelete(artifact)}
                                        actioningId={actioningId}
                                    />
                                ))}
                            </div>
                        )}

                        {viewMode === "list" && (
                            <div className="space-y-3">
                                {artifacts.map((artifact) => (
                                    <ArtifactListItem
                                        key={artifact.id}
                                        artifact={artifact}
                                        isSelected={selectedIds.has(artifact.id)}
                                        onToggleSelect={() => handleToggleSelect(artifact)}
                                        onSetActive={() => handleSetActive(artifact)}
                                        onToggleFavorite={() => handleToggleFavorite(artifact)}
                                        onDelete={() => handleDelete(artifact)}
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
                    </>
                )}
            </div>
        </div>
    );
}

// ----------------------------------------------------------------------
// Sub-components
// ----------------------------------------------------------------------

function ArtifactCard({
    artifact,
    isSelected,
    onToggleSelect,
    onSetActive,
    onToggleFavorite,
    onDelete,
    actioningId,
}: {
    artifact: ImageArtifact;
    isSelected: boolean;
    onToggleSelect: () => void;
    onSetActive: () => void;
    onToggleFavorite: () => void;
    onDelete: () => void;
    actioningId: string | null;
}) {
    const imageUrl = artifact.thumbnailUrl || artifact.imageUrl;
    const isProcessing = actioningId === artifact.id;

    return (
        <div
            className={cn(
                "group relative flex flex-col rounded-xl overflow-hidden border bg-card transition-all duration-200 hover:shadow-md h-full min-w-0",
                isSelected && "ring-2 ring-primary ring-offset-2",
                artifact.isActive && "ring-1 ring-primary border-primary"
            )}
            onClick={onToggleSelect}
        >
            {/* Image Area */}
            <div className="relative aspect-video w-full bg-muted/20 overflow-hidden shrink-0">
                <Image
                    src={imageUrl}
                    alt={`Generated ${artifact.id}`}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                    sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                />

                {isSelected && (
                    <div className="absolute inset-0 bg-primary/10 flex items-center justify-center">
                        <div className="bg-primary text-primary-foreground rounded-full p-1">
                            <Check className="h-4 w-4" />
                        </div>
                    </div>
                )}
            </div>

            {/* Content Area */}
            <div className="p-2.5 flex flex-col gap-2.5 flex-1 justify-between">
                {/* Metadata Row */}
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{new Date(artifact.createdAt).toLocaleDateString()}</span>
                    <Badge variant="secondary" className="font-mono text-[10px] h-5 px-1.5 tracking-wider">
                        #{artifact.generationIndex || "?"}
                    </Badge>
                </div>

                {/* Actions Row */}
                <div className="flex items-center gap-2 pt-1">
                    <Button
                        variant={artifact.isActive ? "secondary" : "secondary"}
                        size="sm"
                        className={cn(
                            "flex-1 h-8 text-xs font-medium shadow-none",
                            artifact.isActive && "bg-secondary/80 hover:bg-secondary cursor-default"
                        )}
                        onClick={(e) => {
                            e.stopPropagation();
                            if (!artifact.isActive) onSetActive();
                        }}
                        disabled={isProcessing}
                    >
                        {isProcessing ? (
                            <Loader2 className="h-3 w-3 animate-spin mr-2" />
                        ) : null}
                        {artifact.isActive ? "当前使用" : "使用"}
                    </Button>

                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 hover:bg-red-50 hover:text-red-500"
                        onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite();
                        }}
                        disabled={isProcessing}
                    >
                        <Heart className={cn("h-4 w-4 transition-colors", artifact.isFavorite ? "fill-red-500 text-red-500" : "text-muted-foreground")} />
                    </Button>

                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 hover:bg-red-50 hover:text-red-600"
                        onClick={(e) => {
                            e.stopPropagation();
                            onDelete();
                        }}
                        disabled={isProcessing || artifact.isActive}
                    >
                        {isProcessing && actioningId === artifact.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                            <Trash2 className="h-4 w-4 text-muted-foreground/70" />
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
}

function ArtifactListItem({
    artifact,
    isSelected,
    onToggleSelect,
    onSetActive,
    onToggleFavorite,
    onDelete,
    actioningId,
}: {
    artifact: ImageArtifact;
    isSelected: boolean;
    onToggleSelect: () => void;
    onSetActive: () => void;
    onToggleFavorite: () => void;
    onDelete: () => void;
    actioningId: string | null;
}) {
    const imageUrl = artifact.thumbnailUrl || artifact.imageUrl;
    const isProcessing = actioningId === artifact.id;

    return (
        <Card
            className={cn(
                "group cursor-pointer transition-all hover:shadow-sm",
                isSelected && "ring-2 ring-primary ring-offset-1",
                artifact.isActive && "border-primary bg-primary/5"
            )}
            onClick={onToggleSelect}
        >
            <CardContent className="p-3 flex items-center gap-4">
                <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-md border bg-muted">
                    <Image
                        src={imageUrl}
                        alt={`Generated ${artifact.id}`}
                        fill
                        className="object-cover"
                        sizes="96px"
                    />
                </div>

                <div className="flex-1 min-w-0 grid gap-1">
                    <div className="flex items-center gap-2">
                        <span className="font-medium text-sm truncate">
                            {artifact.prompt || "无提示词"}
                        </span>
                        {artifact.isActive && (
                            <Badge variant="default" className="text-[10px] h-5">当前使用</Badge>
                        )}
                    </div>
                    <div className="flex items-center text-xs text-muted-foreground gap-3">
                        <span>{new Date(artifact.createdAt).toLocaleString()}</span>
                        <span>#{artifact.generationIndex || "?"}</span>
                        <span>{artifact.model}</span>
                    </div>
                </div>

                <div className="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite();
                        }}
                    >
                        <Heart className={cn("h-4 w-4", artifact.isFavorite ? "fill-red-500 text-red-500" : "")} />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={(e) => {
                            e.stopPropagation();
                            onDelete();
                        }}
                        disabled={artifact.isActive}
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                    <Separator orientation="vertical" className="h-4 mx-1" />
                    <Button
                        size="sm"
                        variant={artifact.isActive ? "secondary" : "default"}
                        className="h-8 text-xs"
                        onClick={(e) => {
                            e.stopPropagation();
                            if (!artifact.isActive) onSetActive();
                        }}
                        disabled={isProcessing || artifact.isActive}
                    >
                        {isProcessing ? <Loader2 className="h-3 w-3 animate-spin" /> : "使用"}
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}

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
        <div className={cn("grid gap-6", artifacts.length === 2 ? "grid-cols-2" : "grid-cols-4")}>
            {artifacts.map((artifact) => {
                // Reuse styled ArtifactCard for consistency even in Compare view, 
                // but we might want stripped down version. 
                // For now, let's use a simplified logical card to maximize image space for comparison.
                const imageUrl = artifact.thumbnailUrl || artifact.imageUrl;
                const isProcessing = actioningId === artifact.id;

                return (
                    <div key={artifact.id} className="space-y-3">
                        <div className={cn(
                            "relative aspect-square w-full rounded-lg overflow-hidden border",
                            artifact.isActive && "ring-2 ring-primary ring-offset-2"
                        )}>
                            <Image
                                src={imageUrl}
                                alt={`Compare ${artifact.id}`}
                                fill
                                className="object-cover"
                                sizes="(max-width: 768px) 50vw, 25vw"
                            />
                        </div>
                        <Button
                            variant={artifact.isActive ? "secondary" : "default"}
                            className="w-full"
                            disabled={isProcessing || artifact.isActive}
                            onClick={() => onSetActive(artifact)}
                        >
                            {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : artifact.isActive ? "当前使用" : "使用此版本"}
                        </Button>
                    </div>
                )
            })}
        </div>
    );
}

function TimelineView({ artifacts }: { artifacts: ImageArtifact[] }) {
    const sorted = [...artifacts].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return (
        <div className="relative space-y-8 pl-4 before:absolute before:inset-0 before:ml-4 before:-translate-x-px before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-muted before:to-transparent">
            {sorted.map((artifact) => (
                <div key={artifact.id} className="relative pl-8">
                    <div className="absolute left-0 top-1 -ml-1.5 h-3 w-3 rounded-full border border-primary bg-background ring-4 ring-background" />
                    <div className="flex flex-col sm:flex-row gap-4">
                        <div className="relative h-24 w-32 shrink-0 rounded-lg overflow-hidden border bg-muted">
                            <Image
                                src={artifact.thumbnailUrl || artifact.imageUrl}
                                alt={`Timeline ${artifact.id}`}
                                fill
                                className="object-cover"
                                sizes="128px"
                            />
                        </div>
                        <div className="space-y-1 pt-1">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-medium">{new Date(artifact.createdAt).toLocaleString()}</span>
                                <Badge variant="outline" className="text-[10px]">#{artifact.generationIndex}</Badge>
                            </div>
                            {artifact.prompt && (
                                <p className="text-sm text-muted-foreground line-clamp-2 max-w-md">
                                    {artifact.prompt}
                                </p>
                            )}
                            {artifact.isActive && (
                                <div className="pt-1">
                                    <Badge>当前使用</Badge>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
