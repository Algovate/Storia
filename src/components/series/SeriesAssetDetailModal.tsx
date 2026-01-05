"use client";

import { useState, useEffect } from "react";
import { Button, Card, CardContent, useToast } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { Users, MapPin, Loader2, X, Film, ArrowRight } from "lucide-react";
import Link from "next/link";

interface AssetUsage {
    characterId?: string;
    characterName?: string;
    sceneId?: string;
    sceneName?: string;
    projectId: string;
    projectName: string;
    episodeNumber: number | null;
}

interface SeriesCharacterDetail {
    id: string;
    name: string;
    description?: string | null;
    appearance?: string | null;
    clothing?: string | null;
    colors?: string | null;
    personality?: string | null;
    gender?: string | null;
    ageRange?: string | null;
    profession?: string | null;
    storyRole?: string | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
    usages: AssetUsage[];
    usageCount: number;
}

interface SeriesLocationDetail {
    id: string;
    name: string;
    description?: string | null;
    setting?: string | null;
    mood?: string | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
    usages: AssetUsage[];
    usageCount: number;
}

interface SeriesAssetDetailModalProps {
    seriesId: string;
    assetType: "character" | "location";
    assetId: string | null;
    onClose: () => void;
}

export function SeriesAssetDetailModal({
    seriesId,
    assetType,
    assetId,
    onClose,
}: SeriesAssetDetailModalProps) {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [character, setCharacter] = useState<SeriesCharacterDetail | null>(null);
    const [location, setLocation] = useState<SeriesLocationDetail | null>(null);

    useEffect(() => {
        if (!assetId) return;

        async function fetchDetail() {
            setIsLoading(true);
            try {
                const endpoint = assetType === "character"
                    ? `/api/series/${seriesId}/characters/${assetId}`
                    : `/api/series/${seriesId}/locations/${assetId}`;
                const res = await fetch(endpoint);
                if (!res.ok) throw new Error("Failed to fetch");
                const data = await res.json();
                if (assetType === "character") {
                    setCharacter(data);
                    setLocation(null);
                } else {
                    setLocation(data);
                    setCharacter(null);
                }
            } catch (error) {
                toast.error("加载资产详情失败");
                onClose();
            } finally {
                setIsLoading(false);
            }
        }

        fetchDetail();
    }, [assetId, assetType, seriesId, toast, onClose]);

    const asset = character || location;
    const usages = asset?.usages || [];

    return (
        <Dialog open={!!assetId} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        {assetType === "character" ? (
                            <Users className="h-5 w-5" />
                        ) : (
                            <MapPin className="h-5 w-5" />
                        )}
                        {isLoading ? "加载中..." : asset?.name || "资产详情"}
                    </DialogTitle>
                </DialogHeader>

                {isLoading ? (
                    <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : asset ? (
                    <div className="space-y-4">
                        {/* Image */}
                        {(asset.thumbnailUrl || asset.imageUrl) && (
                            <div className="flex justify-center">
                                <img
                                    src={asset.thumbnailUrl || asset.imageUrl || ""}
                                    alt={asset.name}
                                    className="w-24 h-24 rounded-lg object-cover border"
                                />
                            </div>
                        )}

                        {/* Basic Info */}
                        <div className="space-y-2 text-sm">
                            {character?.description && (
                                <div>
                                    <span className="text-muted-foreground">描述：</span>
                                    <span>{character.description}</span>
                                </div>
                            )}
                            {character?.appearance && (
                                <div>
                                    <span className="text-muted-foreground">外观：</span>
                                    <span>{character.appearance}</span>
                                </div>
                            )}
                            {location?.setting && (
                                <div>
                                    <span className="text-muted-foreground">场景设定：</span>
                                    <span>{location.setting}</span>
                                </div>
                            )}
                            {location?.mood && (
                                <div>
                                    <span className="text-muted-foreground">氛围：</span>
                                    <span>{location.mood}</span>
                                </div>
                            )}
                        </div>

                        {/* Usage Section */}
                        <div className="border-t pt-4">
                            <div className="flex items-center gap-2 mb-3">
                                <Film className="h-4 w-4 text-primary" />
                                <span className="text-sm font-medium">
                                    被 {usages.length} 个剧集使用
                                </span>
                            </div>

                            {usages.length === 0 ? (
                                <p className="text-sm text-muted-foreground">暂无剧集使用此资产</p>
                            ) : (
                                <div className="space-y-1 max-h-40 overflow-y-auto">
                                    {usages.map((usage, idx) => (
                                        <Link
                                            key={idx}
                                            href={`/projects/${usage.projectId}/story`}
                                            className="flex items-center justify-between p-2 rounded-lg bg-muted/50 hover:bg-muted transition-colors group"
                                        >
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs px-1.5 py-0.5 rounded bg-primary/10 text-primary">
                                                    EP{usage.episodeNumber || "?"}
                                                </span>
                                                <span className="text-sm">{usage.projectName}</span>
                                            </div>
                                            <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end pt-2">
                            <Button variant="outline" size="sm" onClick={onClose}>
                                关闭
                            </Button>
                        </div>
                    </div>
                ) : null}
            </DialogContent>
        </Dialog>
    );
}
