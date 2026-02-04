import { useState, useMemo } from "react";
import { MapPin, Filter, SortAsc, Edit, Trash2 } from "lucide-react";
import { Button, Card, CardContent, Badge } from "@/components/ui";
import Image from "next/image";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator
} from "@/components/ui";
import type { SeriesLocation } from "@/types/episode";
import Link from "next/link";

interface SeriesLocationLibraryProps {
    locations: SeriesLocation[];
    seriesId: string;
    onAddLocation: (name: string) => void;
    isAdding: boolean;
    onDeleteLocation: (id: string) => void;
}

type SortOption = "name" | "recent" | "setting";
type FilterSetting = "all" | "indoor" | "outdoor" | "urban" | "nature" | "space" | "other" | "scifi" | "fantasy";

import { SeriesResourceLibraryLayout } from "./SeriesResourceLibraryLayout";
import { ResourceGridCard } from "@/components/shared/resource/ResourceGridCard";

export function SeriesLocationLibrary({ locations, seriesId, onAddLocation, isAdding, onDeleteLocation }: SeriesLocationLibraryProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [sortBy, setSortBy] = useState<SortOption>("recent");
    const [settingFilter, setSettingFilter] = useState<FilterSetting>("all");
    const [newLocName, setNewLocName] = useState("");

    const filteredLocations = useMemo(() => {
        return locations
            .filter(loc => {
                const matchesSearch = loc.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    (loc.setting || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                    (loc.description || "").toLowerCase().includes(searchQuery.toLowerCase());
                const matchesSetting = settingFilter === "all" || (loc.setting || "other").toLowerCase() === settingFilter;
                return matchesSearch && matchesSetting;
            })
            .sort((a, b) => {
                if (sortBy === "name") return a.name.localeCompare(b.name);
                if (sortBy === "setting") return (a.setting || "").localeCompare(b.setting || "");
                return -1;
            });
    }, [locations, searchQuery, sortBy, settingFilter]);

    const handleAdd = () => {
        if (!newLocName.trim()) return;
        onAddLocation(newLocName);
        setNewLocName("");
    };

    return (
        <SeriesResourceLibraryLayout
            title="系列地点库"
            description="管理系列常驻地点，将在所有关联剧集中保持一致。"
            count={locations.length}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            newItemName={newLocName}
            onNewItemNameChange={setNewLocName}
            onAdd={handleAdd}
            isAdding={isAdding}
            newItemPlaceholder="快速添加新地点..."
            hasItems={filteredLocations.length > 0}
            filterSlot={
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="icon" className="h-9 w-9 shrink-0">
                            <Filter className="h-4 w-4 text-muted-foreground" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setSettingFilter("all")}>全部地点</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setSettingFilter("indoor")}>室内 (Indoor)</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setSettingFilter("outdoor")}>室外 (Outdoor)</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setSettingFilter("urban")}>城市 (Urban)</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setSettingFilter("nature")}>自然 (Nature)</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setSettingFilter("fantasy")}>奇幻 (Fantasy)</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setSettingFilter("scifi")}>科幻 (Sci-Fi)</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            }
            sortSlot={
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="icon" className="h-9 w-9 shrink-0">
                            <SortAsc className="h-4 w-4 text-muted-foreground" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setSortBy("recent")}>最近添加</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setSortBy("name")}>名称 (A-Z)</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setSortBy("setting")}>地点类型</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            }
            emptyState={
                <div className="h-full flex flex-col items-center justify-center text-center p-8 border-2 border-dashed rounded-xl bg-muted/10">
                    <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                        <MapPin className="h-8 w-8 text-muted-foreground/50" />
                    </div>
                    <h3 className="font-semibold text-foreground">没有找到地点</h3>
                    <p className="text-sm text-muted-foreground max-w-xs mt-2">
                        {searchQuery || settingFilter !== "all"
                            ? "尝试调整搜索关键词或过滤器"
                            : "开始添加你的第一个系列地点，它们将自动同步到所有关联剧集中。"}
                    </p>
                </div>
            }
        >
            {filteredLocations.map((loc) => (
                <ResourceGridCard
                    key={loc.id}
                    title={loc.name}
                    href={`/series/${seriesId}/locations/${loc.id}`}
                    imageSrc={loc.thumbnailUrl || loc.imageUrl}
                    badge={loc.setting || undefined}
                    fallbackIcon={MapPin}
                    fallbackText="暂无预览"
                    actions={
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onDeleteLocation(loc.id);
                            }}
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    }
                    subtitle={
                        <div className="flex flex-wrap gap-1.5 items-center">
                            {loc.mood && (
                                <span className="flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                                    {loc.mood}
                                </span>
                            )}
                            {!loc.mood && <span className="opacity-50">未设定氛围</span>}
                        </div>
                    }
                />
            ))}
        </SeriesResourceLibraryLayout>
    );
}
