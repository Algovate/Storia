"use client";

import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/infra/utils";
import { Button } from "@/components/ui/Button";
import { MapPin, Image as ImageIcon, Check, ArrowDownToLine, Search } from "lucide-react";
import Image from "next/image";
import type { SeriesLocation, EpisodeLocation } from "@/types/episode";
import { Input } from "@/components/ui/Input";
import { useState } from "react";

interface SeriesLocationLibraryProps {
    seriesLocations: SeriesLocation[];
    episodeLocations: EpisodeLocation[];
    onUseLocation: (location: SeriesLocation) => void;
    isLoading?: boolean;
    onSelect?: (location: SeriesLocation) => void;
    selectedId?: string;
}

export function SeriesLocationLibrary({
    seriesLocations,
    episodeLocations,
    onUseLocation,
    isLoading,
    onSelect,
    selectedId
}: SeriesLocationLibraryProps) {
    const [searchQuery, setSearchQuery] = useState("");

    // Identify which series locations are already "linked" or "used" in this episode
    // We match by name for simplicity if no direct ID link exists yet in EpisodeLocation
    // (Schema check: EpisodeLocation doesn't have seriesLocationId, but Concept sets them equivalent)
    const usedLocationNames = useMemo(() =>
        new Set(episodeLocations.map(l => l.name)),
        [episodeLocations]);

    const filteredLocations = useMemo(() => {
        if (!searchQuery) return seriesLocations;
        const lower = searchQuery.toLowerCase();
        return seriesLocations.filter(l =>
            l.name.toLowerCase().includes(lower) ||
            l.description?.toLowerCase().includes(lower) ||
            l.setting?.toLowerCase().includes(lower)
        );
    }, [seriesLocations, searchQuery]);

    if (isLoading) {
        return <div className="flex items-center justify-center h-40 text-muted-foreground">加载中...</div>;
    }

    if (seriesLocations.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-muted/10 rounded-lg border border-dashed">
                <MapPin className="w-10 h-10 mb-3 opacity-20" />
                <p>系列资源库暂无地点</p>
                <p className="text-xs opacity-60 mt-1">从单集&ldquo;提升&rdquo;地点后将显示在这里</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full space-y-4">
            <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="搜索系列地点..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                />
            </div>

            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 overflow-y-auto pb-4 custom-scrollbar flex-1 content-start">
                {filteredLocations.map((loc) => {
                    const isSelected = selectedId === loc.id;
                    const isUsed = usedLocationNames.has(loc.name);

                    return (
                        <Card
                            key={loc.id}
                            className={cn(
                                "group relative border overflow-hidden hover:shadow-md transition-all flex flex-col cursor-pointer",
                                isSelected ? "ring-2 ring-primary border-primary" : "border-border"
                            )}
                            onClick={() => onSelect?.(loc)}
                        >
                            <div className="aspect-video bg-muted relative">
                                {loc.imageUrl ? (
                                    <Image
                                        src={loc.imageUrl}
                                        alt={loc.name}
                                        fill
                                        sizes="(max-width: 768px) 33vw, (max-width: 1024px) 25vw, 20vw"
                                        className="object-cover"
                                    />
                                ) : (
                                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30">
                                        <ImageIcon className="w-8 h-8" />
                                    </div>
                                )}

                                {/* Status Indicator */}
                                {isUsed && (
                                    <div className="absolute top-2 right-2 bg-green-500/90 text-white text-[10px] px-2 py-0.5 rounded-full shadow-sm flex items-center gap-1 backdrop-blur-sm">
                                        <Check className="w-3 h-3" />
                                        <span>已引入</span>
                                    </div>
                                )}
                            </div>

                            <div className="p-3 flex-1 flex flex-col">
                                <h4 className="font-medium truncate text-sm" title={loc.name}>{loc.name}</h4>
                                {loc.description && (
                                    <p className="text-xs text-muted-foreground line-clamp-2 mt-1 opacity-70 flex-1">
                                        {loc.description}
                                    </p>
                                )}

                                <Button
                                    className="w-full mt-3 h-8 text-xs"
                                    variant={isUsed ? "outline" : "default"}
                                    size="sm"
                                    onClick={() => !isUsed && onUseLocation(loc)}
                                    disabled={isUsed}
                                >
                                    {isUsed ? (
                                        <span className="text-muted-foreground">已在剧集中</span>
                                    ) : (
                                        <>
                                            <ArrowDownToLine className="w-3 h-3 mr-1.5" />
                                            引入到本集
                                        </>
                                    )}
                                </Button>
                            </div>
                        </Card>
                    );
                })}
            </div>
        </div>
    );
}
