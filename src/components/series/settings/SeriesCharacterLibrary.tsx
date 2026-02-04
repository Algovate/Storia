import { useState, useMemo } from "react";
import { Users, Filter, SortAsc, Edit, Trash2 } from "lucide-react";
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
    onDeleteCharacter: (id: string) => void;
}

type SortOption = "name" | "recent" | "role";
type FilterRole = "all" | "protagonist" | "antagonist" | "supporting" | "other";

import { SeriesResourceLibraryLayout } from "./SeriesResourceLibraryLayout";
import { SeriesResourceCard } from "./SeriesResourceCard";

export function SeriesCharacterLibrary({ characters, seriesId, onAddCharacter, isAdding, onDeleteCharacter }: SeriesCharacterLibraryProps) {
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

    const getRoleLabel = (role: string) => {
        if (!role) return undefined;
        const lower = role.toLowerCase();
        if (lower === "protagonist") return "主角";
        if (lower === "antagonist") return "反派";
        if (lower === "supporting") return "配角";
        if (lower === "deuteragonist") return "配角"; // Customize if needed
        if (lower === "other") return "其他";
        return role;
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
                <SeriesResourceCard
                    key={char.id}
                    title={char.name}
                    href={`/series/${seriesId}/characters/${char.id}`}
                    imageSrc={char.thumbnailUrl || char.imageUrl}
                    badge={getRoleLabel(char.storyRole || "")}
                    fallbackIcon={Users}
                    fallbackText="暂无立绘"
                    onDelete={() => onDeleteCharacter(char.id)}
                    subtitle={
                        <div className="flex flex-wrap gap-1.5 items-center">
                            {char.gender && <span>{
                                char.gender === 'male' ? '男' :
                                    char.gender === 'female' ? '女' :
                                        char.gender === 'other' ? '其他' :
                                            char.gender
                            }</span>}
                            {char.gender && char.ageRange && <span className="w-0.5 h-0.5 rounded-full bg-muted-foreground/50" />}
                            {char.ageRange && <span>{
                                char.ageRange === 'child' ? '儿童' :
                                    char.ageRange === 'teen' ? '青少年' :
                                        char.ageRange === 'adult' ? '成年' :
                                            char.ageRange === 'elder' ? '中老年' :
                                                char.ageRange
                            }</span>}
                            {!char.gender && !char.ageRange && <span>未设定属性</span>}
                        </div>
                    }
                />
            ))}
        </SeriesResourceLibraryLayout>
    );
}
