"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { Loader2, Check, Zap } from "lucide-react";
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
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-foreground">角色列表</span>
                    <span className={cn(
                        "text-[10px] px-1.5 py-0.5 rounded-full font-medium",
                        allConfirmed
                            ? "bg-green-500/10 text-green-600"
                            : "bg-muted text-muted-foreground"
                    )}>
                        {confirmedCount} / {characters.length} 已确认
                    </span>
                </div>

                <div className="flex gap-1">
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs gap-1"
                        onClick={onBatchGenerate}
                        disabled={isBatchGenerating || allHaveImages}
                        title="批量生成"
                    >
                        {isBatchGenerating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Zap className="h-3 w-3" />}
                        生成
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs gap-1"
                        onClick={onBatchConfirm}
                        disabled={!hasAnyImage || allConfirmed}
                        title="批量确认"
                    >
                        <Check className="h-3 w-3" />
                        确认
                    </Button>
                </div>
            </div>

            {/* Progress bar */}
            {characters.length > 0 && (
                <div className="h-1 bg-muted rounded-full overflow-hidden">
                    <div
                        className={cn(
                            "h-full transition-all duration-500 rounded-full",
                            allConfirmed ? "bg-green-500" : "bg-primary"
                        )}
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
