
"use client";

import { useState, useMemo } from "react";
import { Project, Series } from "@/types/project";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Button, useToast } from "@/components/ui";
import { AssetList, AssetDisplayItem } from "./AssetList";
import { AssetCompareDialog } from "../AssetCompareDialog";
import { Users, MapPin, Search } from "lucide-react";
import { Input } from "@/components/ui/Input";

interface SeriesAssetsPanelProps {
    project: Project;
    series: Series; // The linked series
    onRefresh: (background?: boolean) => void;
}

export function SeriesAssetsPanel({ project, series, onRefresh }: SeriesAssetsPanelProps) {
    const toast = useToast();
    const [searchQuery, setSearchQuery] = useState("");
    const [promotingId, setPromotingId] = useState<string | null>(null);
    const [compareDialog, setCompareDialog] = useState<{
        open: boolean;
        asset: AssetDisplayItem;
        type: "character" | "scene";
        direction?: "to-series" | "from-series";
    } | null>(null);

    // Transform Project Characters to AssetDisplayItem
    const characterAssets: AssetDisplayItem[] = useMemo(() => {
        return (project.characters || []).map(c => ({
            id: c.id,
            name: c.name,
            imageUrl: c.referenceImage?.imageUrl,
            thumbnailUrl: c.referenceImage?.thumbnailUrl,
            isLinked: !!c.seriesCharacterId,
            linkedSeriesAssetId: c.seriesCharacterId,
            // We need to extend the Project types to include sync info if not already present
            // currently casting as any for these fields based on LinkedAsset type observed previously
            lastSyncedAt: (c as any).lastSyncedAt,
            lastSyncDirection: (c as any).lastSyncDirection,
        }));
    }, [project.characters]);

    // Transform Project Scenes to AssetDisplayItem
    const sceneAssets: AssetDisplayItem[] = useMemo(() => {
        return (project.story?.scenes || []).map(s => {
            // Scene might not have a direct 'name' field in the type, check if we should use description or if type is incomplete
            // However, previous code accessed s.name. 
            // If Scene definition in types/project.ts is strictly followed, it only has description.
            // But UnboundAssetsSection used s.name. Let's assume it exists on the runtime object or use description as fallback.
            // For now, casting to any for name to avoid build error if runtime object has it.
            // If purely strictly typed, we might need to use `scene.setting` or `scene.description`.
            // Let's rely on 'setting' or use the first few words of description if name is missing.
            const sceneName = (s as any).name || s.setting || (s.description ? s.description.slice(0, 20) + "..." : "Unknown Scene");

            return {
                id: s.id,
                name: sceneName,
                imageUrl: s.referenceImage?.imageUrl,
                thumbnailUrl: s.referenceImage?.thumbnailUrl,
                isLinked: !!s.seriesLocationId,
                linkedSeriesAssetId: s.seriesLocationId,
                lastSyncedAt: (s as any).lastSyncedAt,
                lastSyncDirection: (s as any).lastSyncDirection,
            };
        });
    }, [project.story?.scenes]);

    // Filtering
    const filteredCharacters = useMemo(() =>
        characterAssets.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase())),
        [characterAssets, searchQuery]);

    const filteredScenes = useMemo(() =>
        sceneAssets.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase())),
        [sceneAssets, searchQuery]);

    // Actions
    async function handlePromote(asset: AssetDisplayItem, type: "character" | "scene") {
        setPromotingId(asset.id);
        const endpoint = type === "character"
            ? `/api/series/${series.id}/characters/promote`
            : `/api/series/${series.id}/locations/promote`;

        const payload = type === "character" ? { characterId: asset.id } : { sceneId: asset.id };

        try {
            const res = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (!res.ok) throw new Error("Failed to promote asset");

            toast.success("已添加到系列资产库");
            onRefresh(true);
        } catch (error) {
            toast.error("添加失败");
            console.error(error);
        } finally {
            setPromotingId(null);
        }
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
                <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="搜索资产..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9 bg-muted/40"
                    />
                </div>
                <div className="text-xs text-muted-foreground">
                    共 {characterAssets.length} 角色 · {sceneAssets.length} 场景
                </div>
            </div>

            <Tabs defaultValue="characters" className="w-full">
                <TabsList className="grid w-full grid-cols-2 lg:w-[400px]">
                    <TabsTrigger value="characters" className="gap-2">
                        <Users className="h-4 w-4" />
                        角色 ({filteredCharacters.length})
                    </TabsTrigger>
                    <TabsTrigger value="scenes" className="gap-2">
                        <MapPin className="h-4 w-4" />
                        场景 ({filteredScenes.length})
                    </TabsTrigger>
                </TabsList>

                <div className="mt-4">
                    <TabsContent value="characters" className="m-0 focus-visible:ring-0">
                        <AssetList
                            type="character"
                            assets={filteredCharacters}
                            onPromote={(asset) => handlePromote(asset, "character")}
                            onSync={(asset) => {
                                setCompareDialog({
                                    open: true,
                                    asset,
                                    type: "character",
                                });
                            }}
                            onCompare={(asset) => {
                                setCompareDialog({
                                    open: true,
                                    asset,
                                    type: "character",
                                });
                            }}
                            isLoading={!!promotingId}
                            promotingId={promotingId}
                        />
                    </TabsContent>
                    <TabsContent value="scenes" className="m-0 focus-visible:ring-0">
                        <AssetList
                            type="scene"
                            assets={filteredScenes}
                            onPromote={(asset) => handlePromote(asset, "scene")}
                            onSync={(asset) => {
                                setCompareDialog({
                                    open: true,
                                    asset,
                                    type: "scene",
                                });
                            }}
                            onCompare={(asset) => {
                                setCompareDialog({
                                    open: true,
                                    asset,
                                    type: "scene",
                                });
                            }}
                            isLoading={!!promotingId}
                            promotingId={promotingId}
                        />
                    </TabsContent>
                </div>
            </Tabs>

            {compareDialog && (
                <AssetCompareDialog
                    open={compareDialog.open}
                    onClose={() => setCompareDialog(null)}
                    projectId={project.id}
                    assetType={compareDialog.type}
                    assetId={compareDialog.asset.id}
                    assetName={compareDialog.asset.name}
                    seriesAssetId={compareDialog.asset.linkedSeriesAssetId!}
                    seriesId={series.id}
                    direction={compareDialog.direction || "to-series"} // default, user can switch in dialog usually
                    onSyncComplete={() => {
                        onRefresh(true);
                    }}
                />
            )}
        </div>
    );
}
