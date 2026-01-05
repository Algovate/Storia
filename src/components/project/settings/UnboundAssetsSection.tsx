"use client";

import { useState, useEffect, useCallback } from "react";
import { Button, Card, CardContent, useToast } from "@/components/ui";
import { Users, MapPin, ArrowUpRight, Loader2, RefreshCw, Check } from "lucide-react";

interface UnboundAsset {
    id: string;
    name: string;
    description?: string | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
}

interface UnboundAssetsSectionProps {
    projectId: string;
    seriesId: string;
}

export function UnboundAssetsSection({ projectId, seriesId }: UnboundAssetsSectionProps) {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [unboundCharacters, setUnboundCharacters] = useState<UnboundAsset[]>([]);
    const [unboundScenes, setUnboundScenes] = useState<UnboundAsset[]>([]);
    const [promotingCharacterId, setPromotingCharacterId] = useState<string | null>(null);
    const [promotingSceneId, setPromotingSceneId] = useState<string | null>(null);

    const fetchUnboundAssets = useCallback(async () => {
        setIsLoading(true);
        try {
            // Fetch project characters and scenes
            const res = await fetch(`/api/projects/${projectId}`);
            if (!res.ok) return;
            const project = await res.json();

            // Filter characters without seriesCharacterId
            const characters = (project.characters || []).filter(
                (c: { seriesCharacterId?: string | null }) => !c.seriesCharacterId
            );
            setUnboundCharacters(characters);

            // Filter scenes without seriesLocationId
            const scenes = (project.story?.scenes || []).filter(
                (s: { seriesLocationId?: string | null }) => !s.seriesLocationId
            );
            setUnboundScenes(scenes);
        } catch (error) {
            console.error("Failed to fetch unbound assets:", error);
        } finally {
            setIsLoading(false);
        }
    }, [projectId]);

    useEffect(() => {
        fetchUnboundAssets();
    }, [fetchUnboundAssets]);

    async function handlePromoteCharacter(characterId: string, characterName: string) {
        setPromotingCharacterId(characterId);
        try {
            const res = await fetch(`/api/series/${seriesId}/characters/promote`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ characterId }),
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || "Failed to promote");
            }
            setUnboundCharacters((prev) => prev.filter((c) => c.id !== characterId));
            toast.success(`角色 "${characterName}" 已添加到系列`);
        } catch (error) {
            const msg = error instanceof Error ? error.message : "提升失败";
            toast.error(msg);
        } finally {
            setPromotingCharacterId(null);
        }
    }

    async function handlePromoteScene(sceneId: string, sceneName: string) {
        setPromotingSceneId(sceneId);
        try {
            const res = await fetch(`/api/series/${seriesId}/locations/promote`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ sceneId }),
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || "Failed to promote");
            }
            setUnboundScenes((prev) => prev.filter((s) => s.id !== sceneId));
            toast.success(`场景 "${sceneName}" 已添加到系列`);
        } catch (error) {
            const msg = error instanceof Error ? error.message : "提升失败";
            toast.error(msg);
        } finally {
            setPromotingSceneId(null);
        }
    }

    const hasUnboundAssets = unboundCharacters.length > 0 || unboundScenes.length > 0;

    if (isLoading) {
        return (
            <div className="p-4 rounded-xl bg-card/50 border">
                <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
            </div>
        );
    }

    if (!hasUnboundAssets) {
        return (
            <div className="p-4 rounded-xl bg-green-50/50 dark:bg-green-900/10 border border-green-200 dark:border-green-900">
                <div className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-green-600 dark:text-green-400" />
                    <span className="text-sm text-green-800 dark:text-green-300">所有角色和场景已与系列同步</span>
                </div>
            </div>
        );
    }

    return (
        <div className="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-900 space-y-3">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <ArrowUpRight className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <h3 className="text-xs font-medium text-amber-800 dark:text-amber-300 uppercase tracking-wide">
                        待添加到系列的资产
                    </h3>
                </div>
                <Button variant="ghost" size="sm" onClick={fetchUnboundAssets} className="h-7 px-2">
                    <RefreshCw className="h-3.5 w-3.5" />
                </Button>
            </div>

            <p className="text-xs text-amber-700/80 dark:text-amber-400/80">
                以下角色/场景尚未添加到系列，添加后可在其他剧集中复用。
            </p>

            {/* Unbound Characters */}
            {unboundCharacters.length > 0 && (
                <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                        <Users className="h-3.5 w-3.5" />
                        <span>角色 ({unboundCharacters.length})</span>
                    </div>
                    <div className="space-y-1">
                        {unboundCharacters.map((char) => (
                            <Card key={char.id} className="p-2 bg-background/80">
                                <CardContent className="p-0 flex items-center justify-between">
                                    <div className="flex items-center gap-2 min-w-0">
                                        {char.thumbnailUrl || char.imageUrl ? (
                                            <img
                                                src={char.thumbnailUrl || char.imageUrl || ""}
                                                alt={char.name}
                                                className="w-8 h-8 rounded object-cover"
                                            />
                                        ) : (
                                            <div className="w-8 h-8 rounded bg-muted flex items-center justify-center">
                                                <Users className="h-3.5 w-3.5 text-muted-foreground" />
                                            </div>
                                        )}
                                        <span className="text-sm truncate">{char.name}</span>
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handlePromoteCharacter(char.id, char.name)}
                                        disabled={promotingCharacterId === char.id}
                                        className="h-7 px-2 text-xs"
                                    >
                                        {promotingCharacterId === char.id ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                        ) : (
                                            <>
                                                <ArrowUpRight className="h-3 w-3 mr-1" />
                                                添加
                                            </>
                                        )}
                                    </Button>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            )}

            {/* Unbound Scenes */}
            {unboundScenes.length > 0 && (
                <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                        <MapPin className="h-3.5 w-3.5" />
                        <span>场景 ({unboundScenes.length})</span>
                    </div>
                    <div className="space-y-1">
                        {unboundScenes.map((scene) => (
                            <Card key={scene.id} className="p-2 bg-background/80">
                                <CardContent className="p-0 flex items-center justify-between">
                                    <div className="flex items-center gap-2 min-w-0">
                                        {scene.thumbnailUrl || scene.imageUrl ? (
                                            <img
                                                src={scene.thumbnailUrl || scene.imageUrl || ""}
                                                alt={scene.name}
                                                className="w-8 h-8 rounded object-cover"
                                            />
                                        ) : (
                                            <div className="w-8 h-8 rounded bg-muted flex items-center justify-center">
                                                <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                                            </div>
                                        )}
                                        <span className="text-sm truncate">{scene.name}</span>
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handlePromoteScene(scene.id, scene.name)}
                                        disabled={promotingSceneId === scene.id}
                                        className="h-7 px-2 text-xs"
                                    >
                                        {promotingSceneId === scene.id ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                        ) : (
                                            <>
                                                <ArrowUpRight className="h-3 w-3 mr-1" />
                                                添加
                                            </>
                                        )}
                                    </Button>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
