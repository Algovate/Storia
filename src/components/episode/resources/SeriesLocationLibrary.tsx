
"use client";

import { useMemo } from "react";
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
    const [hoveredId, setHoveredId] = useState<string | null>(null);

    // Identify used locations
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
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-muted/10 rounded-lg border border-dashed m-1">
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

            <div className="flex-1 overflow-y-auto pb-4 custom-scrollbar space-y-2">
                {filteredLocations.map((loc) => {
                    const isSelected = selectedId === loc.id;
                    const isUsed = usedLocationNames.has(loc.name);
                    const isHovered = hoveredId === loc.id;

                    return (
                        <div
                            key={loc.id}
                            className={cn(
                                "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all",
                                "bg-card hover:bg-accent/50",
                                isSelected && "ring-2 ring-primary bg-accent/30",
                                isHovered && !isSelected && "bg-accent/30"
                            )}
                            onClick={() => onSelect?.(loc)}
                            onMouseEnter={() => setHoveredId(loc.id)}
                            onMouseLeave={() => setHoveredId(null)}
                        >
                            {/* Thumbnail */}
                            <div className="w-14 h-14 rounded-md bg-muted flex items-center justify-center overflow-hidden flex-shrink-0 relative border border-border/50">
                                {loc.imageUrl ? (
                                    <Image
                                        src={loc.imageUrl}
                                        alt={loc.name}
                                        fill
                                        className="object-cover"
                                        sizes="56px"
                                    />
                                ) : (
                                    <MapPin className="w-6 h-6 text-muted-foreground/50" />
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
                                    <span className="font-medium text-sm truncate">{loc.name}</span>
                                    {isUsed && (
                                        <span className="px-1.5 py-0.5 text-[10px] font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 rounded">
                                            已引入
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground truncate mt-0.5">
                                    {loc.description || "暂无描述"}
                                </p>
                                {loc.setting && (
                                    <div className="mt-1">
                                        <span className="text-[10px] bg-secondary text-secondary-foreground px-1.5 py-0.5 rounded">
                                            {loc.setting}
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
                                            onUseLocation(loc);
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
