"use client";

import { cn } from "@/lib/infra/utils";
import type { Character } from "@/types/episode";
import { CharacterCard } from "./character/CharacterCard";
import { EmptyState } from "./character/EmptyState";

interface CharacterGridProps {
    characters: Character[];
    generatingId: string | null;
    onGenerate: (characterId: string) => void;
    onConfirm: (characterId: string, imageId?: string) => void;
    onSelect?: (character: Character) => void;
    selectedId?: string;
}

export function CharacterGrid({
    characters,
    generatingId,
    onGenerate,
    onConfirm,
    onSelect,
    selectedId
}: CharacterGridProps) {
    const checkHasImage = (c: Character) => {
        const f = c.defaultForm;
        if (!f) return false;
        return !!(f.faceSheetImageUrl || f.threeViewImageUrl || f.actionPoseImageUrl || f.outfitDesignImageUrl || f.itemDesignImageUrl);
    };

    const confirmedCount = characters.filter(checkHasImage).length;
    const allConfirmed = characters.length > 0 && characters.every(checkHasImage);
    const hasAnyImage = characters.some(checkHasImage);

    if (characters.length === 0) {
        return <EmptyState />;
    }

    return (
        <div className="space-y-3">
            {/* Progress bar */}
            {characters.length > 0 && !allConfirmed && (
                <div className="h-0.5 w-full bg-muted overflow-hidden rounded-full">
                    <div
                        className="h-full bg-primary/50 transition-all duration-700 ease-out"
                        style={{ width: `${(confirmedCount / characters.length) * 100}%` }}
                    />
                </div>
            )}

            {/* Character List */}
            <div className="space-y-2">
                {characters.map((character) => (
                    <CharacterCard
                        key={character.id}
                        character={character}
                        isGenerating={generatingId === character.id}
                        isSelected={selectedId === character.id}
                        onGenerate={() => onGenerate(character.id)}
                        onConfirm={(imageId) => onConfirm(character.id, imageId)}
                        onClick={() => onSelect?.(character)}
                    />
                ))}
            </div>

            {/* Status message */}
            {!allConfirmed && hasAnyImage && (
                <p className="text-[10px] text-center text-muted-foreground">
                    请确认所有角色设定以继续
                </p>
            )}
        </div>
    );
}
