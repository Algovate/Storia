import { useState } from "react";
import { Button, Card, CardContent } from "@/components/ui";
import { Users, MapPin, ArrowUpRight, ArrowDownLeft, Loader2, RefreshCw, Link2 } from "lucide-react";
import { AssetCompareDialog } from "../AssetCompareDialog";
import { Project } from "@/types/project";

interface LinkedAsset {
    id: string;
    name: string;
    seriesCharacterId?: string | null;
    seriesLocationId?: string | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
    lastSyncedAt?: string | null;
    lastSyncDirection?: string | null;
}

interface LinkedAssetsSectionProps {
    project: Project;
    onRefresh?: () => void;
}

interface CompareDialogState {
    open: boolean;
    assetType: "character" | "scene";
    assetId: string;
    assetName: string;
    seriesAssetId: string;
    direction: "to-series" | "from-series";
}

export function LinkedAssetsSection({ project, onRefresh }: LinkedAssetsSectionProps) {
    const [compareDialog, setCompareDialog] = useState<CompareDialogState | null>(null);

    // Compute linked assets from project prop
    const linkedCharacters = (project.characters || []).filter(
        c => c.seriesCharacterId
    ) as unknown as LinkedAsset[]; // Casting because Project types might differ slightly in optionality but structure matches

    const linkedScenes = (project.story?.scenes || []).filter(
        s => s.seriesLocationId
    ) as unknown as LinkedAsset[]; // Casting for similar reasons

    function openCompareDialog(
        assetType: "character" | "scene",
        assetId: string,
        assetName: string,
        seriesAssetId: string,
        direction: "to-series" | "from-series"
    ) {
        setCompareDialog({
            open: true,
            assetType,
            assetId,
            assetName,
            seriesAssetId,
            direction,
        });
    }

    function formatSyncStatus(lastSyncedAt?: string | null, lastSyncDirection?: string | null) {
        if (!lastSyncedAt) return null;
        const date = new Date(lastSyncedAt);
        const timeStr = date.toLocaleDateString("zh-CN") + " " + date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
        const dirStr = lastSyncDirection === "to-series" ? "↗️推送" : lastSyncDirection === "from-series" ? "↙️拉取" : "";
        return `${dirStr} ${timeStr}`;
    }

    const hasLinkedAssets = linkedCharacters.length > 0 || linkedScenes.length > 0;

    if (!hasLinkedAssets) {
        return null;
    }

    return (
        <>
            <div className="p-4 rounded-xl bg-blue-50/50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-900 space-y-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Link2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        <h3 className="text-xs font-medium text-blue-800 dark:text-blue-300 uppercase tracking-wide">
                            已关联系列的资产
                        </h3>
                    </div>
                    {onRefresh && (
                        <Button variant="ghost" size="sm" onClick={onRefresh} className="h-7 px-2" title="刷新列表">
                            <RefreshCw className="h-3.5 w-3.5" />
                        </Button>
                    )}
                </div>

                <p className="text-xs text-blue-700/80 dark:text-blue-400/80">
                    点击按钮对比差异后同步。↗️推送到系列 ↙️从系列拉取
                </p>

                {/* Linked Characters */}
                {linkedCharacters.length > 0 && (
                    <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-xs text-blue-700 dark:text-blue-300">
                            <Users className="h-3.5 w-3.5" />
                            <span>角色 ({linkedCharacters.length})</span>
                        </div>
                        <div className="space-y-1">
                            {linkedCharacters.map((char) => (
                                <Card key={char.id} className="p-2 bg-background/80">
                                    <CardContent className="p-0 flex items-center justify-between">
                                        <div className="flex items-center gap-2 min-w-0 flex-1">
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
                                            <div className="min-w-0 flex-1">
                                                <span className="text-sm truncate block">{char.name}</span>
                                                {formatSyncStatus(char.lastSyncedAt, char.lastSyncDirection) ? (
                                                    <span className="text-[10px] text-muted-foreground truncate block">
                                                        {formatSyncStatus(char.lastSyncedAt, char.lastSyncDirection)}
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] text-muted-foreground/50 truncate block">未同步</span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex gap-1">
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => openCompareDialog(
                                                    "character",
                                                    char.id,
                                                    char.name,
                                                    char.seriesCharacterId!,
                                                    "to-series"
                                                )}
                                                className="h-7 px-2 text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-100"
                                                title="推送到系列"
                                            >
                                                <ArrowUpRight className="h-3 w-3" />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => openCompareDialog(
                                                    "character",
                                                    char.id,
                                                    char.name,
                                                    char.seriesCharacterId!,
                                                    "from-series"
                                                )}
                                                className="h-7 px-2 text-xs text-green-600 hover:text-green-700 hover:bg-green-100"
                                                title="从系列拉取"
                                            >
                                                <ArrowDownLeft className="h-3 w-3" />
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>
                )}

                {/* Linked Scenes */}
                {linkedScenes.length > 0 && (
                    <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-xs text-blue-700 dark:text-blue-300">
                            <MapPin className="h-3.5 w-3.5" />
                            <span>场景 ({linkedScenes.length})</span>
                        </div>
                        <div className="space-y-1">
                            {linkedScenes.map((scene) => (
                                <Card key={scene.id} className="p-2 bg-background/80">
                                    <CardContent className="p-0 flex items-center justify-between">
                                        <div className="flex items-center gap-2 min-w-0 flex-1">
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
                                            <div className="min-w-0 flex-1">
                                                <span className="text-sm truncate block">{scene.name}</span>
                                                {formatSyncStatus(scene.lastSyncedAt, scene.lastSyncDirection) ? (
                                                    <span className="text-[10px] text-muted-foreground truncate block">
                                                        {formatSyncStatus(scene.lastSyncedAt, scene.lastSyncDirection)}
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] text-muted-foreground/50 truncate block">未同步</span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex gap-1">
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => openCompareDialog(
                                                    "scene",
                                                    scene.id,
                                                    scene.name,
                                                    scene.seriesLocationId!,
                                                    "to-series"
                                                )}
                                                className="h-7 px-2 text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-100"
                                                title="推送到系列"
                                            >
                                                <ArrowUpRight className="h-3 w-3" />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => openCompareDialog(
                                                    "scene",
                                                    scene.id,
                                                    scene.name,
                                                    scene.seriesLocationId!,
                                                    "from-series"
                                                )}
                                                className="h-7 px-2 text-xs text-green-600 hover:text-green-700 hover:bg-green-100"
                                                title="从系列拉取"
                                            >
                                                <ArrowDownLeft className="h-3 w-3" />
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>
                )}

                <div className="text-[10px] text-blue-600/70 dark:text-blue-400/70 flex items-center gap-2 pt-1">
                    <ArrowUpRight className="h-3 w-3 text-blue-600" /> 推送到系列
                    <ArrowDownLeft className="h-3 w-3 ml-2 text-green-600" /> 从系列拉取
                </div>
            </div>

            {/* Compare Dialog */}
            {compareDialog && (
                <AssetCompareDialog
                    open={compareDialog.open}
                    onClose={() => setCompareDialog(null)}
                    projectId={project.id}
                    assetType={compareDialog.assetType}
                    assetId={compareDialog.assetId}
                    assetName={compareDialog.assetName}
                    seriesAssetId={compareDialog.seriesAssetId}
                    seriesId={project.seriesId!}
                    direction={compareDialog.direction}
                    onSyncComplete={() => onRefresh && onRefresh()}
                />
            )}
        </>
    );
}
