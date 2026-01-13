import { useState, useMemo } from "react";
import { Package, Loader2, Plus, Search, Filter, SortAsc, Edit } from "lucide-react";
import { Button, Card, CardContent, Badge } from "@/components/ui";
import { Input } from "@/components/ui/Input";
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
}

type SortOption = "name" | "recent" | "category";
type FilterCategory = "all" | "weapon" | "prop" | "decoration" | "tool" | "creature" | "other";

export function SeriesItemLibrary({ items, seriesId, onAddItem, isAdding }: SeriesItemLibraryProps) {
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
                // Recent: assume reverse order or just keep generic
                return -1;
            });
    }, [items, searchQuery, sortBy, categoryFilter]);

    const handleAdd = () => {
        if (!newItemName.trim()) return;
        onAddItem(newItemName);
        setNewItemName("");
    };

    return (
        <div className="space-y-6 h-full flex flex-col">
            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-card/50 p-4 rounded-xl border shadow-sm">
                <div>
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                        系列物品库
                        <Badge variant="secondary" className="rounded-full px-2 h-5 text-xs">
                            {items.length}
                        </Badge>
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">管理系列常驻物品，将在所有关联剧集中保持一致。</p>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-64">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="搜索物品..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 h-9 bg-background/50"
                        />
                    </div>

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
                </div>
            </div>

            {/* Create New Inline */}
            <div className="flex gap-2 items-center bg-muted/30 p-2 rounded-lg border border-dashed hover:border-primary/50 transition-colors focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/20">
                <Plus className="h-4 w-4 text-muted-foreground ml-2" />
                <input
                    type="text"
                    placeholder="快速添加新物品..."
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                    className="flex-1 bg-transparent border-none h-8 text-sm focus:outline-none placeholder:text-muted-foreground/70"
                />
                <Button
                    onClick={handleAdd}
                    disabled={isAdding || !newItemName.trim()}
                    size="sm"
                    variant="ghost"
                    className="h-7 px-3 text-primary hover:text-primary hover:bg-primary/10"
                >
                    {isAdding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "添加"}
                </Button>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto min-h-[300px]">
                {filteredItems.length === 0 ? (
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
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 gap-4 pb-4">
                        {filteredItems.map((item) => (
                            <ItemCard
                                key={item.id}
                                item={item}
                                seriesId={seriesId}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

function ItemCard({ item, seriesId }: { item: SeriesItem; seriesId: string }) {
    return (
        <Link href={`/series/${seriesId}/items/${item.id}`}>
            <Card
                className="group cursor-pointer hover:shadow-lg hover:border-primary/50 transition-all duration-300 overflow-hidden relative"
            >
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity z-10 duration-300 flex flex-col justify-end p-4">
                    <div className="translate-y-4 group-hover:translate-y-0 transition-transform duration-300">
                        <Button size="sm" className="w-full bg-white/10 hover:bg-white/20 backdrop-blur-md border-white/20 text-white">
                            <Edit className="h-3.5 w-3.5 mr-2" />
                            查看详情
                        </Button>
                    </div>
                </div>

                <CardContent className="p-0">
                    {/* Image Area */}
                    <div className="aspect-video w-full bg-muted relative overflow-hidden">
                        {item.imageUrl ? (
                            <Image
                                src={item.thumbnailUrl || item.imageUrl || ""}
                                alt={item.name}
                                fill
                                className="object-cover transition-transform duration-700 group-hover:scale-105"
                                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 33vw, 20vw"
                            />
                        ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-blue-500/5 text-blue-600/40 group-hover:text-blue-600/60 transition-colors">
                                <Package className="h-10 w-10 mb-2" />
                                <span className="text-[10px] font-medium">暂无预览</span>
                            </div>
                        )}

                        {/* Category Badge */}
                        {item.category && (
                            <div className="absolute top-2 left-2 z-20">
                                <Badge variant="secondary" className="bg-background/80 backdrop-blur-sm shadow-sm border text-[10px] h-5 px-1.5 pointer-events-none">
                                    {item.category}
                                </Badge>
                            </div>
                        )}
                    </div>

                    {/* Info Area */}
                    <div className="p-3 bg-card border-t group-hover:bg-muted/30 transition-colors relative z-20">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <h4 className="font-semibold text-sm truncate leading-tight group-hover:text-primary transition-colors">
                                    {item.name}
                                </h4>
                                {item.description && (
                                    <p className="text-[10px] text-muted-foreground/80 mt-1 line-clamp-2">
                                        {item.description}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </Link>
    );
}
