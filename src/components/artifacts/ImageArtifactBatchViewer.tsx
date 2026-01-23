"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { CheckCircle2, Star, Loader2, Heart, HeartOff } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { Button, Badge, Card, CardContent } from "@/components/ui";
import type { ImageArtifactType } from "@prisma/client";

export type ResourceType = "character" | "location" | "item" | "panel" | "scene" | "episode" | "series";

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
    generationIndex: number | null;
    createdAt: Date;
}

interface ImageArtifactBatchViewerProps {
    resourceType: ResourceType;
    resourceId: string;
    batchId: string;
    artifactType?: ImageArtifactType;
    onSelect?: (artifact: ImageArtifact) => Promise<void>;
    onFavorite?: (artifact: ImageArtifact) => Promise<void>;
    multiSelect?: boolean; // Allow selecting multiple artifacts
}

/**
 * Image Artifact Batch Viewer
 * Displays all artifacts from a single batch (for "抽卡" comparison)
 * Optimized for comparing multiple generation results side-by-side
 */
export function ImageArtifactBatchViewer({
    resourceType,
    resourceId,
    batchId,
    artifactType,
    onSelect,
    onFavorite,
    multiSelect = false,
}: ImageArtifactBatchViewerProps) {
    const [artifacts, setArtifacts] = useState<ImageArtifact[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [actioningId, setActioningId] = useState<string | null>(null);

    const fetchBatch = useCallback(async () => {
        setIsLoading(true);
        try {
            const response = await fetch(
                `/api/artifacts/images/history/${resourceType}/${resourceId}/batch/${batchId}`
            );

            if (response.ok) {
                const data = await response.json();
                setArtifacts(data.artifacts || []);
            }
        } catch (error) {
            console.error("Error fetching batch artifacts:", error);
        } finally {
            setIsLoading(false);
        }
    }, [resourceType, resourceId, batchId]);

    useEffect(() => {
        fetchBatch();
    }, [fetchBatch]);

    const handleToggleSelect = (artifact: ImageArtifact) => {
        if (multiSelect) {
            const newSelected = new Set(selectedIds);
            if (newSelected.has(artifact.id)) {
                newSelected.delete(artifact.id);
            } else {
                newSelected.add(artifact.id);
            }
            setSelectedIds(newSelected);
        } else {
            setSelectedIds(new Set([artifact.id]));
        }
    };

    const handleSetActive = async (artifact: ImageArtifact) => {
        if (!onSelect) return;
        setActioningId(artifact.id);
        try {
            await fetch(`/api/artifacts/images/history/artifact/${artifact.id}/set-active`, {
                method: "POST",
            });
            await onSelect(artifact);
            await fetchBatch();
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
            if (onFavorite) {
                await onFavorite(artifact);
            }
            await fetchBatch();
        } catch (error) {
            console.error("Error toggling favorite:", error);
        } finally {
            setActioningId(null);
        }
    };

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
                <p>批次中没有找到制品</p>
            </div>
        );
    }

    // Sort by generationIndex if available
    const sorted = [...artifacts].sort((a, b) => {
        if (a.generationIndex !== null && b.generationIndex !== null) {
            return a.generationIndex - b.generationIndex;
        }
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold">批次结果 ({artifacts.length})</h3>
                    <p className="text-sm text-muted-foreground">
                        从同一批次生成的 {artifacts.length} 个版本
                    </p>
                </div>
                {selectedIds.size > 0 && (
                    <Badge variant="secondary">
                        已选择 {selectedIds.size} 个
                    </Badge>
                )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {sorted.map((artifact) => {
                    const imageUrl = artifact.thumbnailUrl || artifact.imageUrl;
                    const isSelected = selectedIds.has(artifact.id);

                    return (
                        <Card
                            key={artifact.id}
                            className={cn(
                                "relative cursor-pointer transition-all",
                                isSelected && "ring-2 ring-primary",
                                artifact.isActive && "border-primary border-2"
                            )}
                            onClick={() => handleToggleSelect(artifact)}
                        >
                            <CardContent className="p-0">
                                <div className="relative aspect-square">
                                    <Image
                                        src={imageUrl}
                                        alt={`Artifact ${artifact.generationIndex || artifact.id}`}
                                        fill
                                        className="object-cover rounded-t-lg"
                                        sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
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
                                    {artifact.generationIndex !== null && (
                                        <div className="absolute bottom-2 left-2">
                                            <Badge variant="outline" className="text-xs bg-background/80">
                                                #{artifact.generationIndex}
                                            </Badge>
                                        </div>
                                    )}
                                    {isSelected && (
                                        <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                                            <div className="bg-primary text-primary-foreground rounded-full p-2">
                                                <CheckCircle2 className="h-6 w-6" />
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="p-2 space-y-1">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="text-muted-foreground">
                                            {new Date(artifact.createdAt).toLocaleTimeString()}
                                        </span>
                                    </div>
                                    <div className="flex gap-1">
                                        <Button
                                            variant={artifact.isActive ? "default" : "outline"}
                                            size="sm"
                                            className="h-7 text-xs flex-1"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleSetActive(artifact);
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
                                                handleToggleFavorite(artifact);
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
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            {selectedIds.size > 0 && (
                <div className="flex items-center justify-end gap-2 pt-4 border-t">
                    <Button
                        variant="outline"
                        onClick={() => setSelectedIds(new Set())}
                    >
                        取消选择
                    </Button>
                    <Button
                        variant="default"
                        onClick={() => {
                            // Handle batch action on selected items
                            console.log("Selected artifacts:", Array.from(selectedIds));
                        }}
                    >
                        批量操作 ({selectedIds.size})
                    </Button>
                </div>
            )}
        </div>
    );
}
