
import { Button, Card, CardContent, Badge } from "@/components/ui";
import { Users, MapPin, ArrowUpRight, ArrowDownLeft, RefreshCw, Link2, Check, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AssetDisplayItem {
    id: string;
    name: string;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
    // Link status
    isLinked: boolean;
    linkedSeriesAssetId?: string | null;
    // Sync status (only for linked)
    lastSyncedAt?: string | null;
    lastSyncDirection?: string | null;
    hasDiff?: boolean; // Optional: if we can detect diff cheaply
}

interface AssetListProps {
    type: "character" | "scene";
    assets: AssetDisplayItem[];
    onPromote: (asset: AssetDisplayItem) => void;
    onSync: (asset: AssetDisplayItem, direction: "to-series" | "from-series") => void;
    onCompare: (asset: AssetDisplayItem) => void;
    isLoading?: boolean;
    promotingId?: string | null;
}

export function AssetList({ type, assets, onPromote, onSync, onCompare, isLoading, promotingId }: AssetListProps) {
    const Icon = type === "character" ? Users : MapPin;
    const typeLabel = type === "character" ? "角色" : "场景";

    if (assets.length === 0) {
        return (
            <div className="text-center py-8 text-muted-foreground bg-muted/30 rounded-xl border border-dashed">
                <Icon className="h-8 w-8 mx-auto mb-2 opacity-20" />
                <p className="text-sm">暂无{typeLabel}</p>
            </div>
        );
    }

    return (
        <div className="space-y-2">
            {assets.map((asset) => {
                const isLinked = asset.isLinked;
                const isPromoting = promotingId === asset.id;

                return (
                    <Card key={asset.id} className="group overflow-hidden transition-all hover:border-primary/20">
                        <CardContent className="p-0">
                            <div className="flex items-center p-3 gap-3">
                                {/* Thumbnail */}
                                <div className="h-10 w-10 shrink-0 rounded-md bg-muted overflow-hidden relative border border-border/50">
                                    {asset.thumbnailUrl || asset.imageUrl ? (
                                        <img
                                            src={asset.thumbnailUrl || asset.imageUrl || ""}
                                            alt={asset.name}
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <div className="h-full w-full flex items-center justify-center text-muted-foreground/30">
                                            <Icon className="h-5 w-5" />
                                        </div>
                                    )}
                                </div>

                                {/* Info */}
                                <div className="flex-1 min-w-0 grid gap-0.5">
                                    <div className="flex items-center gap-2">
                                        <span className="font-medium text-sm truncate">{asset.name}</span>
                                        {isLinked ? (
                                            <Badge variant="outline" className="h-5 px-1.5 text-[10px] bg-blue-500/10 text-blue-600 border-blue-200 gap-1">
                                                <Link2 className="h-2.5 w-2.5" />
                                                已关联
                                            </Badge>
                                        ) : (
                                            <Badge variant="outline" className="h-5 px-1.5 text-[10px] bg-amber-500/10 text-amber-600 border-amber-200">
                                                未关联
                                            </Badge>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                        {isLinked ? (
                                            asset.lastSyncedAt ? (
                                                <span className="flex items-center gap-1">
                                                    <Check className="h-3 w-3 text-green-500" />
                                                    上次同步: {new Date(asset.lastSyncedAt).toLocaleDateString()}
                                                </span>
                                            ) : (
                                                <span className="text-muted-foreground/50">从未同步</span>
                                            )
                                        ) : (
                                            <span>可添加到系列资产库</span>
                                        )}
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="flex items-center gap-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                                    {isLinked ? (
                                        <>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => onCompare(asset)}
                                                className="h-8 px-2.5 text-xs font-medium"
                                                title="对比与同步"
                                            >
                                                <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                                                同步
                                            </Button>
                                        </>
                                    ) : (
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => onPromote(asset)}
                                            disabled={isPromoting || isLoading}
                                            className="h-8 px-3 text-xs"
                                        >
                                            {isPromoting ? (
                                                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                            ) : (
                                                <>
                                                    <ArrowUpRight className="h-3.5 w-3.5 mr-1.5" />
                                                    添加到系列
                                                </>
                                            )}
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );
}
