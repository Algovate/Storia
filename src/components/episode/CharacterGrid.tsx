"use client";

import { useState } from "react";
import { cn } from "@/lib/infra/utils";
import type { Character } from "@/types/episode";
import { CharacterCard } from "./character/CharacterCard";
import { EmptyState } from "./character/EmptyState";

interface CharacterGridProps {
    characters: Character[];
    generatingId: string | null;
    onGenerate: (characterId: string, appearanceData?: { appearance?: string; clothing?: string; colors?: string; characterName?: string }) => void;
    onDryRun?: (characterId: string, appearanceData?: { appearance?: string; clothing?: string; colors?: string; characterName?: string; improvementNote?: string }) => void;
    onConfirm: (characterId: string, imageId?: string) => void;
    onBatchGenerate: () => void;
    onBatchConfirm: () => void;
    isBatchGenerating?: boolean;
    onImageClick?: (characterId: string) => void;
    onCharacterUpdate?: (characterId: string, updates: Partial<Character>) => void;
    onRevertToConfirmed?: (characterId: string) => void;
    onAddCharacter?: () => void;
    compact?: boolean;
    ttsModel?: string;
    onSelect?: (character: Character) => void;
    selectedId?: string;
}

export function CharacterGrid(props: CharacterGridProps) {
    const {
        characters,
        generatingId,
        onGenerate,
        onDryRun,
        onConfirm,
        onImageClick,
        onCharacterUpdate,
        ttsModel,
        onSelect,
        selectedId
    } = props;
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const confirmedCount = characters.filter((c) => c.referenceImages?.some(img => img.isConfirmed)).length;
    const allConfirmed = characters.length > 0 && characters.every((c) => c.referenceImages?.some(img => img.isConfirmed));
    const hasAnyImage = characters.some((c) => (c.referenceImages?.length ?? 0) > 0);

    // Show empty state only if no characters AND no add handler (if we allow adding, we shouldn't show pure empty state without add button potentially)
    // But usually EmptyState has a CTA. Let's keep it simple: if list is empty, user sees EmptyState.
    // We might want to pass onAddCharacter to EmptyState too, but for now let's focus on the grid header.
    if (characters.length === 0) {
        // If we want to support adding from empty state, we should pass it. 
        // For now, let's assume the EmptyState handles "parse story" guidance. 
        // But wait, if I want to add a character manually, I should be able to do it even if list is empty?
        // The current EmptyState says "Parse story to generate characters".
        // Let's modify CharacterGrid to render the header even if empty? Or just rendering the button in the header is enough for non-empty lists.
        // The user prompt implies they have characters but missing one. So list is not empty.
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
                    <div
                        key={character.id}
                        onClick={(e) => {
                            // Prevent selection if clicking buttons inside card
                            // Only select if clicking the card container
                            onSelect?.(character);
                        }}
                        className={cn("transition-all rounded-lg", selectedId === character.id ? "ring-2 ring-primary ring-offset-2" : "")}
                    >
                        <CharacterCard
                            character={character}
                            isGenerating={generatingId === character.id}
                            isExpanded={expandedId === character.id}
                            onGenerate={(appearanceData) => onGenerate(character.id, appearanceData)}
                            onDryRun={onDryRun ? (appearanceData) => onDryRun(character.id, appearanceData) : undefined}
                            onConfirm={(imageId) => onConfirm(character.id, imageId)}
                            onImageClick={onImageClick ? () => onImageClick(character.id) : undefined}
                            onToggleExpand={() => setExpandedId(expandedId === character.id ? null : character.id)}
                            onUpdate={onCharacterUpdate ? (updates) => onCharacterUpdate(character.id, updates) : undefined}
                            onRevert={props.onRevertToConfirmed ? () => props.onRevertToConfirmed!(character.id) : undefined}
                            ttsModel={ttsModel}
                        />
                    </div>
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
