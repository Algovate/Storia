
"use client";

import { useMemo } from "react";
import { cn } from "@/lib/infra/utils";
import { Button } from "@/components/ui/Button";
import { Package, Check, ArrowDownToLine, Search } from "lucide-react";
import Image from "next/image";
import type { SeriesItem, EpisodeItem } from "@/types/episode";
import { Input } from "@/components/ui/Input";
import { useState } from "react";

interface SeriesItemLibraryProps {
    seriesItems: SeriesItem[];
    episodeItems: EpisodeItem[];
    onUseItem: (item: SeriesItem) => void;
    isLoading?: boolean;
    onSelect?: (item: SeriesItem) => void;
    selectedId?: string;
}

export function SeriesItemLibrary({
    seriesItems,
    episodeItems,
    onUseItem,
    isLoading,
    onSelect,
    selectedId
}: SeriesItemLibraryProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [hoveredId, setHoveredId] = useState<string | null>(null);

    // Identify used items (by name matching)
    const usedItemNames = useMemo(() =>
        new Set(episodeItems.map(i => i.name)),
        [episodeItems]);

    const filteredItems = useMemo(() => {
        if (!searchQuery) return seriesItems;
        const lower = searchQuery.toLowerCase();
        return seriesItems.filter(i =>
            i.name.toLowerCase().includes(lower) ||
            i.description?.toLowerCase().includes(lower) ||
            i.category?.toLowerCase().includes(lower)
        );
    }, [seriesItems, searchQuery]);

    if (isLoading) {
        return <div className="flex items-center justify-center h-40 text-muted-foreground">加载中...</div>;
    }

    if (seriesItems.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-muted/10 rounded-lg border border-dashed m-1">
                <Package className="w-10 h-10 mb-3 opacity-20" />
                <p>系列资源库暂无物品</p>
                <p className="text-xs opacity-60 mt-1">从单集&ldquo;提升&rdquo;物品后将显示在这里</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full space-y-4">
            <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="搜索系列物品..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                />
            </div>

            <div className="flex-1 overflow-y-auto pb-4 custom-scrollbar space-y-2">
                {filteredItems.map((item) => {
                    const isSelected = selectedId === item.id;
                    const isUsed = usedItemNames.has(item.name);
                    const isHovered = hoveredId === item.id;

                    return (
                        <div
                            key={item.id}
                            className={cn(
                                "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all",
                                "bg-card hover:bg-accent/50",
                                isSelected && "ring-2 ring-primary bg-accent/30",
                                isHovered && !isSelected && "bg-accent/30"
                            )}
                            onClick={() => onSelect?.(item)}
                            onMouseEnter={() => setHoveredId(item.id)}
                            onMouseLeave={() => setHoveredId(null)}
                        >
                            {/* Thumbnail */}
                            <div className="w-14 h-14 rounded-md bg-muted flex items-center justify-center overflow-hidden flex-shrink-0 relative border border-border/50">
                                {item.imageUrl ? (
                                    <Image
                                        src={item.imageUrl}
                                        alt={item.name}
                                        fill
                                        className="object-cover"
                                        sizes="56px"
                                    />
                                ) : (
                                    <Package className="w-6 h-6 text-muted-foreground/50" />
                                )}
                                {/* Used Indicator */}
                                {isUsed && (
                                    <div className="absolute bottom-0 right-0 w-4 h-4 bg-green-500 rounded-tl-md flex items-center justify-center">
                                        <Check className="w-3 h-3 text-white" />
                                    </div>
                                )}
                            </div>

                            {/* Content */}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="font-medium text-sm truncate">{item.name}</span>
                                    {isUsed && (
                                        <span className="px-1.5 py-0.5 text-[10px] font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 rounded">
                                            已引入
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground truncate mt-0.5">
                                    {item.description || "暂无描述"}
                                </p>
                                {item.category && (
                                    <div className="mt-1">
                                        <span className="text-[10px] bg-secondary text-secondary-foreground px-1.5 py-0.5 rounded">
                                            {item.category}
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-1 flex-shrink-0">
                                {!isUsed ? (
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 hover:bg-muted"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onUseItem(item);
                                        }}
                                        title="引入到本集"
                                    >
                                        <ArrowDownToLine className="w-4 h-4" />
                                    </Button>
                                ) : (
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        disabled
                                        className="h-8 w-8 opacity-50"
                                        title="已在剧集中"
                                    >
                                        <Check className="w-4 h-4 text-green-600" />
                                    </Button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
