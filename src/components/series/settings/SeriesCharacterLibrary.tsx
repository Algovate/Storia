import { useState, useMemo } from "react";
import { Users, Filter, SortAsc, Edit } from "lucide-react";
import { Button, Badge, Card, CardContent } from "@/components/ui";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator
} from "@/components/ui";
import type { SeriesCharacter } from "@/types/episode";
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

import { SeriesResourceLibraryLayout } from "./SeriesResourceLibraryLayout";

export function SeriesCharacterLibrary({ characters, seriesId, onAddCharacter, isAdding }: SeriesCharacterLibraryProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [sortBy, setSortBy] = useState<SortOption>("recent");
    const [roleFilter, setRoleFilter] = useState<FilterRole>("all");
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
                return -1;
            });
    }, [characters, searchQuery, sortBy, roleFilter]);

    const handleAdd = () => {
        if (!newCharName.trim()) return;
        onAddCharacter(newCharName);
        setNewCharName("");
    };

    return (
        <SeriesResourceLibraryLayout
            title="系列角色库"
            description="管理系列常驻角色，将在所有关联剧集中保持一致。"
            count={characters.length}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            newItemName={newCharName}
            onNewItemNameChange={setNewCharName}
            onAdd={handleAdd}
            isAdding={isAdding}
            newItemPlaceholder="快速添加新角色..."
            hasItems={filteredCharacters.length > 0}
            filterSlot={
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
                        <DropdownMenuItem onClick={() => setSortBy("role")}>角色定位</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            }
            emptyState={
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
            }
        >
            {filteredCharacters.map((char) => (
                <CharacterCard
                    key={char.id}
                    character={char}
                    seriesId={seriesId}
                />
            ))}
        </SeriesResourceLibraryLayout>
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
                    <div className="aspect-video w-full bg-muted relative overflow-hidden">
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
