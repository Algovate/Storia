"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { Loader2, Check, Zap, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Character } from "@/types/project";
import { CharacterCard } from "./character/CharacterCard";
import { EmptyState } from "./character/EmptyState";

interface CharacterGridProps {
    characters: Character[];
    generatingId: string | null;
    onGenerate: (characterId: string) => void;
    onConfirm: (characterId: string) => void;
    onBatchGenerate: () => void;
    onBatchConfirm: () => void;
    isBatchGenerating?: boolean;
    onImageClick?: (characterId: string) => void;
    onCharacterUpdate?: (characterId: string, updates: Partial<Character>) => void;
    compact?: boolean;
    ttsModel?: string;
}

export function CharacterGrid({
    characters,
    generatingId,
    onGenerate,
    onConfirm,
    onBatchGenerate,
    onBatchConfirm,
    isBatchGenerating = false,
    onImageClick,
    onCharacterUpdate,
    ttsModel,
}: CharacterGridProps) {
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const confirmedCount = characters.filter((c) => c.referenceImage?.isConfirmed).length;
    const allConfirmed = characters.length > 0 && characters.every((c) => c.referenceImage?.isConfirmed);
    const hasAnyImage = characters.some((c) => c.referenceImage?.imageUrl);
    const allHaveImages = characters.every((c) => c.referenceImage?.imageUrl);

    if (characters.length === 0) {
        return <EmptyState />;
    }

    return (
        <div className="space-y-3">
            {/* Header with stats and actions */}
            <div className="flex items-center justify-between pb-2 border-b border-border/40">
                <div className="flex items-center gap-3">
                    <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                        <span className="bg-primary/10 text-primary p-1 rounded-md">
                            <Users className="w-3.5 h-3.5" />
                        </span>
                        Cast & Characters
                    </h3>

                    <div className="h-4 w-px bg-border/60 mx-1"></div>

                    <div className="flex items-center gap-1.5 bg-muted/50 px-2 py-1 rounded-full border border-border/50">
                        <div className={cn(
                            "w-1.5 h-1.5 rounded-full animate-pulse",
                            allConfirmed ? "bg-green-500" : "bg-primary"
                        )}></div>
                        <span className="text-[10px] font-medium text-muted-foreground">
                            {confirmedCount} / {characters.length} Ready
                        </span>
                    </div>
                </div>

                <div className="flex gap-1">
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2.5 text-xs gap-1.5 text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors"
                        onClick={onBatchGenerate}
                        disabled={isBatchGenerating || allHaveImages}
                        title="Generate Sketches for All"
                    >
                        {isBatchGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
                        <span className="hidden sm:inline">Generate All</span>
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        className={cn(
                            "h-7 px-2.5 text-xs gap-1.5 transition-colors",
                            hasAnyImage && !allConfirmed
                                ? "text-green-600 bg-green-500/10 hover:bg-green-500/20 hover:text-green-700"
                                : "text-muted-foreground hover:text-foreground hover:bg-muted/80"
                        )}
                        onClick={onBatchConfirm}
                        disabled={!hasAnyImage || allConfirmed}
                        title="Confirm All Available"
                    >
                        <Check className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Confirm All</span>
                    </Button>
                </div>
            </div>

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
                        isExpanded={expandedId === character.id}
                        onGenerate={() => onGenerate(character.id)}
                        onConfirm={() => onConfirm(character.id)}
                        onImageClick={onImageClick ? () => onImageClick(character.id) : undefined}
                        onToggleExpand={() => setExpandedId(expandedId === character.id ? null : character.id)}
                        onUpdate={onCharacterUpdate ? (updates) => onCharacterUpdate(character.id, updates) : undefined}
                        ttsModel={ttsModel}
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
