"use client";

import { useState } from "react";
import { Button, Card, CardContent, useToast } from "@/components/ui";
import { Users, MapPin, ArrowUpRight, Loader2, X, Sparkles } from "lucide-react";

interface NewAsset {
    id: string;
    name: string;
    description?: string | null;
    appearance?: string | null;
    setting?: string | null;
}

interface NewAssetsPromotionPanelProps {
    seriesId: string | null;
    newCharacters: NewAsset[];
    newScenes: NewAsset[];
    onDismiss: () => void;
    onPromoteComplete?: () => void;
}

export function NewAssetsPromotionPanel({
    seriesId,
    newCharacters,
    newScenes,
    onDismiss,
    onPromoteComplete,
}: NewAssetsPromotionPanelProps) {
    const toast = useToast();
    const [promotingCharacterId, setPromotingCharacterId] = useState<string | null>(null);
    const [promotingSceneId, setPromotingSceneId] = useState<string | null>(null);
    const [promotedCharacterIds, setPromotedCharacterIds] = useState<Set<string>>(new Set());
    const [promotedSceneIds, setPromotedSceneIds] = useState<Set<string>>(new Set());
    const [isBatchPromoting, setIsBatchPromoting] = useState(false);

    // Don't show if not part of a series or no new assets
    if (!seriesId || (newCharacters.length === 0 && newScenes.length === 0)) {
        return null;
    }

    const hasUnpromotedAssets =
        newCharacters.some((c) => !promotedCharacterIds.has(c.id)) ||
        newScenes.some((s) => !promotedSceneIds.has(s.id));

    if (!hasUnpromotedAssets) {
        return null;
    }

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
            setPromotedCharacterIds((prev) => new Set([...prev, characterId]));
            toast.success(`角色 "${characterName}" 已添加到系列`);
            onPromoteComplete?.();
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
            setPromotedSceneIds((prev) => new Set([...prev, sceneId]));
            toast.success(`场景 "${sceneName}" 已添加到系列`);
            onPromoteComplete?.();
        } catch (error) {
            const msg = error instanceof Error ? error.message : "提升失败";
            toast.error(msg);
        } finally {
            setPromotingSceneId(null);
        }
    }

    async function handleBatchPromoteCharacters() {
        const unpromotedChars = newCharacters.filter((c) => !promotedCharacterIds.has(c.id));
        if (unpromotedChars.length === 0) return;

        setIsBatchPromoting(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/characters/promote-batch`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ characterIds: unpromotedChars.map(c => c.id) }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || "批量提升失败");
            }

            const result = await res.json();

            // Mark all successfully promoted characters
            setPromotedCharacterIds(prev => {
                const newSet = new Set(prev);
                // If API returns results array, filter successes. Otherwise assume all succeeded if status 200 (legacy fallback)
                if (result.results) {
                    result.results.forEach((r: any) => {
                        if (r.success) newSet.add(r.characterId);
                    });
                } else {
                    unpromotedChars.forEach(c => newSet.add(c.id));
                }
                return newSet;
            });

            toast.success(result.message || `成功添加 ${unpromotedChars.length} 个角色`);
            onPromoteComplete?.();
        } catch (error) {
            const msg = error instanceof Error ? error.message : "批量提升失败";
            toast.error(msg);
        } finally {
            setIsBatchPromoting(false);
        }
    }

    const unpromotedCharacters = newCharacters.filter((c) => !promotedCharacterIds.has(c.id));
    const unpromotedScenes = newScenes.filter((s) => !promotedSceneIds.has(s.id));

    return (
        <div className="fixed bottom-4 right-4 z-50 w-80 animate-in slide-in-from-bottom-4">
            <Card className="border-primary/20 shadow-lg bg-gradient-to-br from-primary/5 to-transparent">
                <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-primary" />
                            <span className="text-sm font-medium">发现新资产</span>
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={onDismiss}
                            className="h-6 w-6 p-0"
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                    <div className="flex items-center justify-between mb-3">
                        <p className="text-xs text-muted-foreground">
                            以下角色/场景未在系列中，是否添加？
                        </p>
                        {unpromotedCharacters.length > 1 && (
                            <Button
                                variant="link"
                                size="sm"
                                onClick={handleBatchPromoteCharacters}
                                disabled={isBatchPromoting}
                                className="h-auto p-0 text-xs font-semibold text-primary"
                            >
                                {isBatchPromoting ? (
                                    <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                ) : (
                                    <ArrowUpRight className="h-3 w-3 mr-1" />
                                )}
                                全部添加 ({unpromotedCharacters.length})
                            </Button>
                        )}
                    </div>

                    <div className="space-y-2 max-h-60 overflow-y-auto">
                        {unpromotedCharacters.map((char) => (
                            <div
                                key={char.id}
                                className="flex items-center justify-between p-2 rounded-lg bg-background/50 border"
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <Users className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                    <span className="text-sm truncate">{char.name}</span>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handlePromoteCharacter(char.id, char.name)}
                                    disabled={promotingCharacterId === char.id || isBatchPromoting}
                                    className="h-7 px-2 text-xs flex-shrink-0"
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
                            </div>
                        ))}

                        {unpromotedScenes.map((scene) => (
                            <div
                                key={scene.id}
                                className="flex items-center justify-between p-2 rounded-lg bg-background/50 border"
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                    <span className="text-sm truncate">{scene.name}</span>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handlePromoteScene(scene.id, scene.name)}
                                    disabled={promotingSceneId === scene.id}
                                    className="h-7 px-2 text-xs flex-shrink-0"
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
                            </div>
                        ))}
                    </div>

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={onDismiss}
                        className="w-full mt-3 text-xs"
                    >
                        稍后处理
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}
