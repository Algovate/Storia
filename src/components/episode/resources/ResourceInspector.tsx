
import { Button } from "@/components/ui/Button";
import { ScrollArea, Separator, Badge } from "@/components/ui";
import type { SeriesCharacter } from "@prisma/client";
import type { Character, SeriesItem, EpisodeItem, EpisodeLocation, SeriesLocation } from "@/types/episode";
import { MapPin, Users, Package, Edit2, Trash2, ArrowDownToLine, ArrowUpToLine, Upload, Image as ImageIcon, Library, Loader2 } from "lucide-react";
import Image from "next/image";

// Union type for all possible selectable items
export type InspectableItem =
    | (EpisodeLocation & { type: "episode-location" })
    | (SeriesLocation & { type: "series-location" })
    | (Character & { type: "episode-character" })
    | (SeriesCharacter & { type: "series-character" })
    | (EpisodeItem & { type: "episode-item" })
    | (SeriesItem & { type: "series-item" });

interface ResourceInspectorProps {
    item: InspectableItem | null;
    seriesId?: string | null;
    onUse?: (item: InspectableItem) => void;
    onEdit?: (item: InspectableItem) => void;
    onDelete?: (item: InspectableItem) => void;
    onPromote?: (item: InspectableItem) => void;
    onPush?: (item: InspectableItem) => void;
    isPromoting?: boolean;
}

export function ResourceInspector({
    item,
    seriesId,
    onUse,
    onEdit,
    onDelete,
    onPromote,
    onPush,
    isPromoting = false
}: ResourceInspectorProps) {
    if (!item) {
        return (
            <div className="w-80 border-l bg-muted/10 h-full flex flex-col items-center justify-center text-muted-foreground p-6 text-center">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-4">
                    <Library className="w-6 h-6 opacity-30" />
                </div>
                <p className="text-sm">选择左侧列表中的项目以查看详情</p>
            </div>
        );
    }

    const getImageUrl = (item: InspectableItem) => {
        if ("imageUrl" in item && item.imageUrl) return item.imageUrl;
        // For characters, we might need to look at referenceImages if available or handle it differently
        // But for now, let's assume if it doesn't have imageUrl it might default to empty or we check referenceImages
        if (item.type === "episode-character") {
            // If the Character type loaded has referenceImages
            const char = item as any; // Cast to access potential relations
            if (char.referenceImages && char.referenceImages.length > 0) {
                return char.referenceImages[0].url;
            }
        }
        return null;
    };

    const imageUrl = getImageUrl(item);
    // Type guards/helpers
    const isSeries = item.type.startsWith("series-");
    const isCharacter = item.type.includes("character");
    const isItem = item.type.includes("item");

    // Check if this episode location/item can be promoted
    const canPromote = (item.type === "episode-location" &&
        seriesId &&
        !isSeries &&
        (item as EpisodeLocation).seriesLocationId === null) ||
        (item.type === "episode-item" &&
            seriesId &&
            !isSeries &&
            (item as EpisodeItem).seriesItemId === null) ||
        (item.type === "episode-character" &&
            seriesId &&
            !isSeries &&
            (item as Character).seriesCharacterId === null);

    const canPush =
        item &&
        seriesId &&
        !isSeries &&
        ((item.type === "episode-character" && (item as Character).seriesCharacterId !== null) ||
            (item.type === "episode-item" && (item as EpisodeItem).seriesItemId !== null) ||
            (item.type === "episode-location" && (item as EpisodeLocation).seriesLocationId !== null));

    return (
        <div className="w-80 border-l bg-background h-full flex flex-col">
            <ScrollArea className="flex-1">
                <div className="p-0">
                    {/* Header Image */}
                    <div className="relative w-full aspect-video bg-muted/30">
                        {imageUrl ? (
                            <Image
                                src={imageUrl}
                                alt={item.name}
                                fill
                                className="object-cover"
                                sizes="(max-width: 768px) 100vw, 320px"
                            />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                                <ImageIcon className="w-8 h-8 opacity-20" />
                            </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
                        <div className="absolute bottom-4 left-4 right-4 text-white">
                            <h2 className="text-lg font-bold leading-tight line-clamp-2">{item.name}</h2>
                            <div className="flex items-center gap-2 mt-1">
                                <Badge variant={isSeries ? "default" : "secondary"} className="text-[10px] h-5 px-1.5">
                                    {isSeries ? "系列库" : "本集"}
                                </Badge>
                                <span className="text-xs opacity-80 truncate">
                                    {isCharacter ? "角色" : isItem ? "物品" : (item as any).setting || "场景"}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Metadata */}
                    <div className="p-6 space-y-6">

                        {/* Description */}
                        <div className="space-y-2">
                            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">简介</h4>
                            <p className="text-sm text-foreground/90 leading-relaxed">
                                {item.description || "暂无描述"}
                            </p>
                        </div>

                        {/* Character Specifics */}
                        {isCharacter && (
                            <>
                                <div className="space-y-2">
                                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">外观特征</h4>
                                    <div className="text-sm text-muted-foreground space-y-1">
                                        {(item as any).appearance && (
                                            <p><span className="opacity-70">外貌：</span>{(item as any).appearance}</p>
                                        )}
                                        {(item as any).clothing && (
                                            <p><span className="opacity-70">服装：</span>{(item as any).clothing}</p>
                                        )}
                                        {(item as any).colors && (
                                            <p><span className="opacity-70">配色：</span>{(item as any).colors}</p>
                                        )}
                                    </div>
                                </div>
                            </>
                        )}

                        <Separator />

                        {/* Metadata Grid */}
                        <div className="grid grid-cols-2 gap-4 text-xs">
                            <div>
                                <span className="block text-muted-foreground mb-1">创建时间</span>
                                <span className="font-mono">{(item as any).createdAt ? new Date((item as any).createdAt).toLocaleDateString() : '-'}</span>
                            </div>
                            <div>
                                <span className="block text-muted-foreground mb-1">ID</span>
                                <span className="font-mono truncate block" title={item.id}>{item.id.slice(0, 8)}...</span>
                            </div>
                        </div>

                    </div>
                </div>
            </ScrollArea>

            {/* Actions Footer */}
            <div className="p-4 border-t bg-muted/5 space-y-2">
                {isSeries && onUse && (
                    <Button onClick={() => onUse(item)} className="w-full gap-2" size="sm">
                        <ArrowDownToLine className="w-4 h-4" />
                        引入本集
                    </Button>
                )}

                {canPromote && onPromote && (
                    <Button
                        onClick={() => onPromote(item)}
                        className="w-full gap-2"
                        size="sm"
                        variant="default"
                        disabled={isPromoting}
                    >
                        {isPromoting ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                提升中...
                            </>
                        ) : (
                            <>
                                <ArrowUpToLine className="w-4 h-4" />
                                提升到系列
                            </>
                        )}
                    </Button>
                )}

                {canPush && onPush && (
                    <Button
                        onClick={() => onPush(item)}
                        className="w-full gap-2"
                        size="sm"
                        variant="secondary"
                    >
                        <Upload className="w-4 h-4" />
                        更新到系列
                    </Button>
                )}

                <div className="flex gap-2">
                    {onEdit && (
                        <Button variant="outline" size="sm" onClick={() => onEdit(item)} className="flex-1 gap-2">
                            <Edit2 className="w-3.5 h-3.5" />
                            编辑
                        </Button>
                    )}
                    {onDelete && (
                        <Button variant="outline" size="sm" onClick={() => onDelete(item)} className="flex-1 gap-2 text-destructive hover:text-destructive hover:bg-destructive/10">
                            <Trash2 className="w-3.5 h-3.5" />
                            删除
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
}

