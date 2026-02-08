import { useMemo, useState } from "react";
import { Users, Search } from "lucide-react";
import type { SeriesCharacter } from "@/types/episode";
import type { Character } from "@/types/episode";
import { Input } from "@/components/ui/Input";
import { SeriesCharacterCard } from "./SeriesCharacterCard";
import { useVoicePreview } from "@/hooks/useVoicePreview";
import { useCharacterSearch } from "@/hooks/useCharacterSearch";
import { ImportExportPanel } from "@/components/shared/ImportExportPanel";

interface SeriesCharacterLibraryProps {
    seriesCharacters: SeriesCharacter[];
    episodeCharacters: Character[];
    onUseCharacter: (character: SeriesCharacter) => void;
    isLoading?: boolean;
    onSelect?: (character: SeriesCharacter) => void;
    selectedId?: string;
    seriesId?: string;
    onRefresh?: () => void;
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
    const { playingId, loadingId, playPreview } = useVoicePreview();
    const { searchQuery, setSearchQuery, filteredItems: filteredCharacters } = useCharacterSearch(seriesCharacters);

    const handlePlayPreview = async (character: SeriesCharacter, e: React.MouseEvent) => {
        e.stopPropagation();
        const voiceId = character.voiceConfig?.voiceId;
        if (voiceId) {
            await playPreview(character.id, voiceId);
        }
    };

    // Identify used characters
    const usedCharacterNames = useMemo(() =>
        new Set(episodeCharacters.map(c => c.name)),
        [episodeCharacters]);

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
            {/* Import/Export Panel */}
            {seriesId && <ImportExportPanel type="series" id={seriesId} onRefresh={onRefresh} />}

            <div className="relative px-4">
                <Search className="absolute left-6.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="搜索系列角色..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                />
            </div>

            <div className="flex-1 overflow-y-auto pb-4 custom-scrollbar space-y-2 p-4 pt-0">
                {filteredCharacters.map((character) => (
                    <SeriesCharacterCard
                        key={character.id}
                        character={character}
                        isUsed={usedCharacterNames.has(character.name)}
                        isSelected={selectedId === character.id}
                        onSelect={() => onSelect?.(character)}
                        onUseCharacter={onUseCharacter}
                        onPlayPreview={handlePlayPreview}
                        playingId={playingId}
                        loadingPreviewId={loadingId}
                    />
                ))}
            </div>
        </div>
    );
}
