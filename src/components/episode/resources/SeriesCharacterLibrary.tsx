
"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/infra/utils";
import { Button } from "@/components/ui/Button";
import { Users, Check, ArrowDownToLine, Search, FileDown } from "lucide-react";
import Image from "next/image";
import type { SeriesCharacter } from "@/types/episode";
import type { Character } from "@/types/episode";
import { Input } from "@/components/ui/Input";
import { CharacterImportExport } from "@/components/character/CharacterImportExport";

interface SeriesCharacterLibraryProps {
    seriesCharacters: SeriesCharacter[];
    episodeCharacters: Character[];
    onUseCharacter: (character: SeriesCharacter) => void;
    isLoading?: boolean;
    onSelect?: (character: SeriesCharacter) => void;
    selectedId?: string;
    seriesId?: string; // Add seriesId for import/export
    onRefresh?: () => void; // Add refresh callback
}

export function SeriesCharacterLibrary({
    seriesCharacters,
    episodeCharacters,
    onUseCharacter,
    isLoading,
    onSelect,
    selectedId,
    seriesId,
    onRefresh
}: SeriesCharacterLibraryProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [hoveredId, setHoveredId] = useState<string | null>(null);
    const [showImportExport, setShowImportExport] = useState(false);

    // Identify used characters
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
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground bg-muted/10 rounded-lg border border-dashed m-1">
                <Users className="w-10 h-10 mb-3 opacity-20" />
                <p>系列资源库暂无角色</p>
                <p className="text-xs opacity-60 mt-1">从单集&ldquo;提升&rdquo;角色后将显示在这里</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full space-y-4">
            {/* 导入/导出按钮 */}
            {seriesId && (
                <div className="flex justify-end px-4 pt-4">
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShowImportExport(!showImportExport)}
                    >
                        <FileDown className="mr-2 h-3 w-3" />
                        {showImportExport ? "隐藏" : "显示"}导入/导出
                    </Button>
                </div>
            )}

            {/* Import/Export Panel */}
            {showImportExport && seriesId && (
                <div className="mx-4 border rounded-lg p-4 bg-muted/30">
                    <CharacterImportExport
                        type="series"
                        id={seriesId}
                        onImportComplete={() => {
                            setShowImportExport(false);
                            onRefresh?.();
                        }}
                        onExportComplete={() => {
                            // Keep panel open to show success
                        }}
                    />
                </div>
            )}

            <div className="relative px-4">
                <Search className="absolute left-6.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="搜索系列角色..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                />
            </div>

            <div className="flex-1 overflow-y-auto pb-4 custom-scrollbar space-y-2">
                {filteredCharacters.map((character) => {
                    const isSelected = selectedId === character.id;
                    const isUsed = usedCharacterNames.has(character.name);
                    const isHovered = hoveredId === character.id;

                    return (
                        <div
                            key={character.id}
                            className={cn(
                                "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all",
                                "bg-card hover:bg-accent/50",
                                isSelected && "ring-2 ring-primary bg-accent/30",
                                isHovered && !isSelected && "bg-accent/30"
                            )}
                            onClick={() => onSelect?.(character)}
                            onMouseEnter={() => setHoveredId(character.id)}
                            onMouseLeave={() => setHoveredId(null)}
                        >
                            {/* Thumbnail */}
                            <div className="w-14 h-14 rounded-md bg-muted flex items-center justify-center overflow-hidden flex-shrink-0 relative border border-border/50">
                                {character.imageUrl ? (
                                    <Image
                                        src={character.imageUrl}
                                        alt={character.name}
                                        fill
                                        className="object-cover"
                                        sizes="56px"
                                        style={{ objectPosition: 'top' }}
                                    />
                                ) : (
                                    <Users className="w-6 h-6 text-muted-foreground/50" />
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
                                    <span className="font-medium text-sm truncate">{character.name}</span>
                                    {isUsed && (
                                        <span className="px-1.5 py-0.5 text-[10px] font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 rounded">
                                            已引入
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground truncate mt-0.5">
                                    {character.description || character.appearance || "暂无描述"}
                                </p>
                                {character.storyRole && (
                                    <div className="mt-1">
                                        <span className="text-[10px] bg-secondary text-secondary-foreground px-1.5 py-0.5 rounded">
                                            {character.storyRole}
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
                                            onUseCharacter(character);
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
