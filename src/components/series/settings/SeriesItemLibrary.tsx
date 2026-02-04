import { useState, useMemo } from "react";
import { Package, Filter, SortAsc, Edit, Trash2 } from "lucide-react";
import { Button, Card, CardContent, Badge } from "@/components/ui";
import Image from "next/image";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator
} from "@/components/ui";
import type { SeriesItem } from "@/types/episode";
import Link from "next/link";

interface SeriesItemLibraryProps {
    items: SeriesItem[];
    seriesId: string;
    onAddItem: (name: string) => void;
    isAdding: boolean;
    onDeleteItem: (id: string) => void;
}

type SortOption = "name" | "recent" | "category";
type FilterCategory = "all" | "weapon" | "prop" | "decoration" | "tool" | "creature" | "other";

import { SeriesResourceLibraryLayout } from "./SeriesResourceLibraryLayout";
import { ResourceGridCard } from "@/components/shared/resource/ResourceGridCard";

export function SeriesItemLibrary({ items, seriesId, onAddItem, isAdding, onDeleteItem }: SeriesItemLibraryProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [sortBy, setSortBy] = useState<SortOption>("recent");
    const [categoryFilter, setCategoryFilter] = useState<FilterCategory>("all");
    const [newItemName, setNewItemName] = useState("");

    const filteredItems = useMemo(() => {
        return items
            .filter(item => {
                const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    (item.category || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                    (item.description || "").toLowerCase().includes(searchQuery.toLowerCase());
                const matchesCategory = categoryFilter === "all" || (item.category || "other").toLowerCase() === categoryFilter;
                return matchesSearch && matchesCategory;
            })
            .sort((a, b) => {
                if (sortBy === "name") return a.name.localeCompare(b.name);
                if (sortBy === "category") return (a.category || "").localeCompare(b.category || "");
                return -1;
            });
    }, [items, searchQuery, sortBy, categoryFilter]);

    const handleAdd = () => {
        if (!newItemName.trim()) return;
        onAddItem(newItemName);
        setNewItemName("");
    };

    return (
        <SeriesResourceLibraryLayout
            title="系列物品库"
            description="管理系列常驻物品，将在所有关联剧集中保持一致。"
            count={items.length}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            newItemName={newItemName}
            onNewItemNameChange={setNewItemName}
            onAdd={handleAdd}
            isAdding={isAdding}
            newItemPlaceholder="快速添加新物品..."
            hasItems={filteredItems.length > 0}
            filterSlot={
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="icon" className="h-9 w-9 shrink-0">
                            <Filter className="h-4 w-4 text-muted-foreground" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setCategoryFilter("all")}>全部物品</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setCategoryFilter("weapon")}>武器 (Weapon)</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setCategoryFilter("prop")}>道具 (Prop)</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setCategoryFilter("decoration")}>装饰 (Decoration)</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setCategoryFilter("tool")}>工具 (Tool)</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setCategoryFilter("creature")}>生物 (Creature)</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setCategoryFilter("other")}>其他 (Other)</DropdownMenuItem>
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
                        <DropdownMenuItem onClick={() => setSortBy("category")}>类别</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            }
            emptyState={
                <div className="h-full flex flex-col items-center justify-center text-center p-8 border-2 border-dashed rounded-xl bg-muted/10">
                    <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                        <Package className="h-8 w-8 text-muted-foreground/50" />
                    </div>
                    <h3 className="font-semibold text-foreground">没有找到物品</h3>
                    <p className="text-sm text-muted-foreground max-w-xs mt-2">
                        {searchQuery || categoryFilter !== "all"
                            ? "尝试调整搜索关键词或过滤器"
                            : "开始添加你的第一个系列物品，它们将自动同步到所有关联剧集中。"}
                    </p>
                </div>
            }
        >
            {filteredItems.map((item) => (
                <ResourceGridCard
                    key={item.id}
                    title={item.name}
                    href={`/series/${seriesId}/items/${item.id}`}
                    imageSrc={item.thumbnailUrl || item.imageUrl}
                    badge={item.category || undefined}
                    fallbackIcon={Package}
                    fallbackText="暂无预览"
                    actions={
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onDeleteItem(item.id);
                            }}
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    }
                    subtitle={
                        item.description ? (
                            <p className="line-clamp-2">
                                {item.description}
                            </p>
                        ) : null
                    }
                />
            ))}
        </SeriesResourceLibraryLayout>
    );
}
