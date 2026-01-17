"use client";

import { useMemo } from "react";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/infra/utils";
import { Button } from "@/components/ui/Button";
import { Users, Image as ImageIcon, Check, ArrowDownToLine, Search } from "lucide-react";
import Image from "next/image";
import type { SeriesCharacter } from "@/types/episode";
import type { Character } from "@/types/episode";
import { Input } from "@/components/ui/Input";
import { useState } from "react";

interface SeriesCharacterLibraryProps {
    seriesCharacters: SeriesCharacter[];
    episodeCharacters: Character[];
    onUseCharacter: (character: SeriesCharacter) => void;
    isLoading?: boolean;
    onSelect?: (character: SeriesCharacter) => void;
    selectedId?: string;
}

export function SeriesCharacterLibrary({
    seriesCharacters,
    episodeCharacters,
    onUseCharacter,
    isLoading,
    onSelect,
    selectedId
}: SeriesCharacterLibraryProps) {
    const [searchQuery, setSearchQuery] = useState("");

    // Identify which series characters are already "linked" or "used" in this episode
    const usedCharacterNames = useMemo(() =>
        new Set(episodeCharacters.map(c => c.name)),
        [episodeCharacters]);

    const filteredCharacters = useMemo(() => {
        if (!searchQuery) return seriesCharacters;
        const lower = searchQuery.toLowerCase();
        return seriesCharacters.filter(c =>
            c.name.toLowerCase().includes(lower) ||
            c.description?.toLowerCase().includes(lower) ||
            c.storyRole?.toLowerCase().includes(lower) ||
            c.appearance?.toLowerCase().includes(lower)
        );
    }, [seriesCharacters, searchQuery]);

    if (isLoading) {
        return <div className="flex items-center justify-center h-40 text-muted-foreground">加载中...</div>;
    }

    if (seriesCharacters.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-muted/10 rounded-lg border border-dashed">
                <Users className="w-10 h-10 mb-3 opacity-20" />
                <p>系列资源库暂无角色</p>
                <p className="text-xs opacity-60 mt-1">从单集&ldquo;提升&rdquo;角色后将显示在这里</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full space-y-4">
            <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="搜索系列角色..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                />
            </div>

            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 overflow-y-auto pb-4 custom-scrollbar flex-1 content-start">
                {filteredCharacters.map((character) => {
                    const isSelected = selectedId === character.id;
                    const isUsed = usedCharacterNames.has(character.name);

                    return (
                        <Card
                            key={character.id}
                            className={cn(
                                "group relative border overflow-hidden hover:shadow-md transition-all flex flex-col cursor-pointer",
                                isSelected ? "ring-2 ring-primary border-primary" : "border-border"
                            )}
                            onClick={() => onSelect?.(character)}
                        >
                            <div className="aspect-video bg-muted relative">
                                {character.imageUrl ? (
                                    <Image
                                        src={character.imageUrl}
                                        alt={character.name}
                                        fill
                                        sizes="(max-width: 768px) 33vw, (max-width: 1024px) 25vw, 20vw"
                                        className="object-cover"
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
                                <h4 className="font-medium text-sm line-clamp-1">{character.name}</h4>
                                {character.storyRole && (
                                    <span className="text-xs text-muted-foreground">{character.storyRole}</span>
                                )}
                                {character.description && (
                                    <p className="text-xs text-muted-foreground line-clamp-2">{character.description}</p>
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
                                            onUseCharacter(character);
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
