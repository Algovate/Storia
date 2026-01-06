import { useState, useMemo } from "react";
import { Users, Loader2, Plus, Search, Filter, SortAsc, Edit } from "lucide-react";
import { Button, Card, CardContent, CompactSelect, Badge } from "@/components/ui";
import { Input } from "@/components/ui/Input";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator
} from "@/components/ui";
import type { SeriesCharacter } from "@/types/project";
import { cn } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";

interface SeriesCharacterLibraryProps {
    characters: SeriesCharacter[];
    seriesId: string;
    onAddCharacter: (name: string) => void;
    isAdding: boolean;
}

type SortOption = "name" | "recent" | "role";
type FilterRole = "all" | "protagonist" | "antagonist" | "supporting" | "other";

export function SeriesCharacterLibrary({ characters, seriesId, onAddCharacter, isAdding }: SeriesCharacterLibraryProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [sortBy, setSortBy] = useState<SortOption>("recent");
    const [roleFilter, setRoleFilter] = useState<FilterRole>("all");
    const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false); // To implement later if complex creation needed
    const [newCharName, setNewCharName] = useState("");

    const filteredCharacters = useMemo(() => {
        return characters
            .filter(char => {
                const matchesSearch = char.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    (char.storyRole || "").toLowerCase().includes(searchQuery.toLowerCase());
                const matchesRole = roleFilter === "all" || (char.storyRole || "other").toLowerCase().includes(roleFilter);
                return matchesSearch && matchesRole;
            })
            .sort((a, b) => {
                if (sortBy === "name") return a.name.localeCompare(b.name);
                if (sortBy === "role") return (a.storyRole || "").localeCompare(b.storyRole || "");
                // Default to recent (assuming array order effectively implies creation time or we'd need timestamps)
                // Since we don't have explicit createdAt in SeriesCharacter interface yet, we rely on array order (reverse) or just ID.
                // Let's assume input characters are standard order, so "recent" might mean just reversing or keeping as is if appended.
                // Effectively, let's reverse for "recent" to show newest first if they are appended.
                return -1;
            });
    }, [characters, searchQuery, sortBy, roleFilter]);

    const handleAdd = () => {
        if (!newCharName.trim()) return;
        onAddCharacter(newCharName);
        setNewCharName("");
    };

    return (
        <div className="space-y-6 h-full flex flex-col">
            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-card/50 p-4 rounded-xl border shadow-sm">
                <div>
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                        系列角色库
                        <Badge variant="secondary" className="rounded-full px-2 h-5 text-xs">
                            {characters.length}
                        </Badge>
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">管理系列常驻角色，将在所有关联剧集中保持一致。</p>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-64">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="搜索角色..."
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
                            <DropdownMenuItem onClick={() => setRoleFilter("all")}>全部角色</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => setRoleFilter("protagonist")}>主角</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setRoleFilter("supporting")}>配角</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setRoleFilter("antagonist")}>反派</DropdownMenuItem>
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
                            <DropdownMenuItem onClick={() => setSortBy("role")}>角色定位</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>

            {/* Create New Inline (Simplified for now, could be a modal) */}
            <div className="flex gap-2 items-center bg-muted/30 p-2 rounded-lg border border-dashed hover:border-primary/50 transition-colors focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/20">
                <Plus className="h-4 w-4 text-muted-foreground ml-2" />
                <input
                    type="text"
                    placeholder="快速添加新角色..."
                    value={newCharName}
                    onChange={(e) => setNewCharName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                    className="flex-1 bg-transparent border-none h-8 text-sm focus:outline-none placeholder:text-muted-foreground/70"
                />
                <Button
                    onClick={handleAdd}
                    disabled={isAdding || !newCharName.trim()}
                    size="sm"
                    variant="ghost"
                    className="h-7 px-3 text-primary hover:text-primary hover:bg-primary/10"
                >
                    {isAdding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "添加"}
                </Button>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto min-h-[300px]">
                {filteredCharacters.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-8 border-2 border-dashed rounded-xl bg-muted/10">
                        <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                            <Users className="h-8 w-8 text-muted-foreground/50" />
                        </div>
                        <h3 className="font-semibold text-foreground">没有找到角色</h3>
                        <p className="text-sm text-muted-foreground max-w-xs mt-2">
                            {searchQuery || roleFilter !== "all"
                                ? "尝试调整搜索关键词或过滤器"
                                : "开始添加你的第一个系列角色，它们将自动同步到所有关联剧集中。"}
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 gap-4 pb-4">
                        {filteredCharacters.map((char) => (
                            <CharacterCard
                                key={char.id}
                                character={char}
                                seriesId={seriesId}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

function CharacterCard({ character, seriesId }: { character: SeriesCharacter; seriesId: string }) {
    const imageSrc = character.thumbnailUrl || character.imageUrl;
    const shouldUnoptimize = !!imageSrc && (imageSrc.startsWith("http://") || imageSrc.startsWith("data:"));

    return (
        <Link href={`/series/${seriesId}/characters/${character.id}`}>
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
                    <div className="aspect-[3/4] w-full bg-muted relative overflow-hidden">
                        {imageSrc ? (
                            <Image
                                src={imageSrc}
                                alt={character.name}
                                fill
                                className="object-cover transition-transform duration-700 group-hover:scale-105"
                                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1536px) 25vw, 16vw"
                                unoptimized={shouldUnoptimize}
                            />
                        ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-primary/5 text-primary/40 group-hover:text-primary/60 transition-colors">
                                <Users className="h-12 w-12 mb-2" />
                                <span className="text-xs font-medium">暂无立绘</span>
                            </div>
                        )}

                        {/* Role Badge (Top Left) */}
                        {character.storyRole && (
                            <div className="absolute top-2 left-2 z-20">
                                <Badge variant="secondary" className="bg-background/80 backdrop-blur-sm shadow-sm border text-[10px] h-5 px-1.5 pointer-events-none">
                                    {character.storyRole}
                                </Badge>
                            </div>
                        )}
                    </div>

                    {/* Info Area */}
                    <div className="p-3 bg-card border-t group-hover:bg-muted/30 transition-colors relative z-20">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <h4 className="font-semibold text-sm truncate leading-tight group-hover:text-primary transition-colors">
                                    {character.name}
                                </h4>
                                <div className="text-[10px] text-muted-foreground/80 mt-1 flex flex-wrap gap-1.5 items-center">
                                    {character.gender && <span>{character.gender === 'male' ? '男' : character.gender === 'female' ? '女' : character.gender}</span>}
                                    {character.gender && character.ageRange && <span className="w-0.5 h-0.5 rounded-full bg-muted-foreground/50" />}
                                    {character.ageRange && <span>{character.ageRange}</span>}
                                    {!character.gender && !character.ageRange && <span>未设定属性</span>}
                                </div>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </Link>
    );
}
