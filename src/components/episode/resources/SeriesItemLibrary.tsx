"use client";

import { useMemo } from "react";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/infra/utils";
import { Button } from "@/components/ui/Button";
import { Package, Image as ImageIcon, Check, ArrowDownToLine, Search } from "lucide-react";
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

    // Identify which series items are already "linked" or "used" in this episode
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
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-muted/10 rounded-lg border border-dashed">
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

            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 overflow-y-auto pb-4 custom-scrollbar flex-1 content-start">
                {filteredItems.map((item) => {
                    const isSelected = selectedId === item.id;
                    const isUsed = usedItemNames.has(item.name);

                    return (
                        <Card
                            key={item.id}
                            className={cn(
                                "group relative border overflow-hidden hover:shadow-md transition-all flex flex-col cursor-pointer",
                                isSelected ? "ring-2 ring-primary border-primary" : "border-border"
                            )}
                            onClick={() => onSelect?.(item)}
                        >
                            <div className="aspect-video bg-muted relative">
                                {item.imageUrl ? (
                                    <Image
                                        src={item.imageUrl}
                                        alt={item.name}
                                        fill
                                        className="object-cover"
                                        sizes="(max-width: 768px) 33vw, (max-width: 1200px) 25vw, 20vw"
                                    />
                                ) : (
                                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30">
                                        <ImageIcon className="w-8 h-8" />
                                    </div>
                                )}
                                {isUsed && (
                                    <div className="absolute top-2 right-2">
                                        <div className="bg-green-500 text-white rounded-full p-1">
                                            <Check className="w-3 h-3" />
                                        </div>
                                    </div>
                                )}
                            </div>
                            <div className="p-3 space-y-1 flex-1 flex flex-col">
                                <h4 className="font-medium text-sm line-clamp-1">{item.name}</h4>
                                {item.category && (
                                    <span className="text-xs text-muted-foreground">{item.category}</span>
                                )}
                                {item.description && (
                                    <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                                )}
                            </div>
                            {!isUsed && (
                                <div className="p-2 border-t">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="w-full"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onUseItem(item);
                                        }}
                                    >
                                        <ArrowDownToLine className="w-3 h-3 mr-1" />
                                        引入本集
                                    </Button>
                                </div>
                            )}
                        </Card>
                    );
                })}
            </div>
        </div>
    );
}
