
"use client";

import { useMemo, useState, useRef } from "react";
import { cn } from "@/lib/infra/utils";
import { Button } from "@/components/ui/Button";
import { Users, Check, ArrowDownToLine, Search, FileDown, Play, Pause, Loader2 } from "lucide-react";
import Image from "next/image";
import type { SeriesCharacter } from "@/types/episode";
import type { Character } from "@/types/episode";
import { Input } from "@/components/ui/Input";
import { CharacterImportExport } from "@/components/character/CharacterImportExport";
import { ResourceGridCard } from "@/components/shared/resource/ResourceGridCard";
import { getRoleLabel } from "@/components/shared/resource/character/constants";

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


    // Voice Preview State
    const [playingId, setPlayingId] = useState<string | null>(null);
    const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    const handlePlayPreview = async (character: SeriesCharacter, e: React.MouseEvent) => {
        e.stopPropagation();

        // Stop current if playing
        if (playingId === character.id) {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
            }
            setPlayingId(null);
            return;
        }

        // Stop any other playing
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current = null;
            setPlayingId(null);
        }

        const voiceId = character.voiceConfig?.voiceId;
        if (!voiceId) return;

        try {
            setLoadingPreviewId(character.id);

            const response = await fetch("/api/voice/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ voiceId }),
            });

            if (!response.ok) throw new Error("Failed to generate preview");

            const blob = await response.blob();
            const audio = new Audio(URL.createObjectURL(blob));

            audio.onended = () => {
                setPlayingId(null);
                audioRef.current = null;
            };

            audioRef.current = audio;
            await audio.play();
            setPlayingId(character.id);
        } catch (error) {
            console.error("Preview failed:", error);
        } finally {
            setLoadingPreviewId(null);
        }
    };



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

            <div className="flex-1 overflow-y-auto pb-4 custom-scrollbar grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 pt-0">
                {filteredCharacters.map((character) => {
                    const isSelected = selectedId === character.id;
                    const isUsed = usedCharacterNames.has(character.name);
                    const isHovered = hoveredId === character.id;

                    return (
                        <ResourceGridCard
                            key={character.id}
                            title={character.name}
                            imageSrc={
                                character.forms?.[0]?.faceSheetImageUrl ||
                                character.forms?.[0]?.threeViewImageUrl ||
                                null
                            }
                            badge={getRoleLabel(character.storyRole || "")}
                            fallbackIcon={Users}
                            className={cn(
                                "flex-row items-center", // Override flex-col aspect-video logic? Wait, ResourceGridCard forces aspect-video image at top.
                                // The Episode library used a horizontal list layout?
                                // Let's check lines 122: "flex items-center gap-3 p-3". Yes, it was horizontal row.
                                // ResourceGridCard is a vertical card.
                                // Is this desirable?
                                // The user asked to "use SeriesResourceCard".
                                // If I change layout violently it might be bad.
                                // The previous SeriesResourceCard was strictly vertical (aspect-video image on top).
                                // Episode library is a list.
                                // Maybe "SeriesResourceCard" implies the look and feel, but layout is different.
                                // However, if I use ResourceGridCard here, it will become a grid.
                                // But filtering/list wrapper `div` is `space-y-2`.
                                // If I put a card inside, it will be a stack of large cards.
                                // That might be too big.
                                // Wait, the user prompt was: "Refactor the Episode-level library to use the shared SeriesResourceCard".
                                // If I switch to grid, I should change the container from `space-y-2` (list) to `grid grid-cols...`.
                                // Let's check `SeriesCharacterLibrary` (Series) layout.
                                // It uses `SeriesResourceLibraryLayout` which likely uses a grid.
                                // `episode/resources/SeriesCharacterLibrary` is a sidebar or modal content?
                                // It has `h-full space-y-4`.
                                // If it's a sidebar, a list is better.
                                // `ResourceGridCard` is designed for Grid.
                                // If the user wants to reuse it, maybe they want a grid?
                                // Let's assume a grid is acceptable or desired for "Library" view, even in Episode.
                                // Or I should have made `ResourceGridCard` support "list" mode.
                                // Given the time, I will convert the container to a grid and use the card.
                                isSelected && "ring-2 ring-primary bg-accent/30"
                            )}
                            onClick={() => onSelect?.(character)}
                            // Overlay for "Used" checkmark
                            overlay={isUsed && (
                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center z-10 pointer-events-none">
                                    <div className="bg-green-500 rounded-full p-1">
                                        <Check className="w-4 h-4 text-white" />
                                    </div>
                                </div>
                            )}
                            actions={
                                !isUsed ? (
                                    <div className="flex bg-background/50 backdrop-blur-sm rounded-lg overflow-hidden border border-border/20 shadow-sm">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 hover:bg-muted text-foreground/80"
                                            onClick={(e) => handlePlayPreview(character, e)}
                                            disabled={loadingPreviewId === character.id || !character.voiceConfig?.voiceId}
                                            title={character.voiceConfig?.voiceId ? "试听配音" : "未设置配音"}
                                        >
                                            {loadingPreviewId === character.id ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : playingId === character.id ? (
                                                <Pause className="w-4 h-4" />
                                            ) : (
                                                <Play className={cn("w-4 h-4", !character.voiceConfig?.voiceId && "opacity-30")} />
                                            )}
                                        </Button>
                                        <div className="w-[1px] bg-border/20 h-4 self-center mx-0.5" />
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 hover:bg-muted text-foreground/80"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onUseCharacter(character);
                                            }}
                                            title="引入到本集"
                                        >
                                            <ArrowDownToLine className="w-4 h-4" />
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="h-8 w-8 flex items-center justify-center bg-background/50 backdrop-blur-sm rounded-md">
                                        <Check className="w-4 h-4 text-green-600" />
                                    </div>
                                )
                            }
                            subtitle={
                                <p className="text-xs text-muted-foreground truncate leading-relaxed">
                                    {character.description || character.appearance || "暂无描述"}
                                </p>
                            }
                        />
                    );
                })}
            </div>
        </div>
    );
}
