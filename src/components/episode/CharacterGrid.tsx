"use client";

import { useState } from "react";
import { cn } from "@/lib/infra/utils";
import type { Character } from "@/types/episode";
import { CharacterCard } from "./character/CharacterCard";
import { EmptyState } from "./character/EmptyState";
import { Button } from "@/components/ui/Button";
import { FileDown } from "lucide-react";
import { CharacterImportExport } from "@/components/character/CharacterImportExport";

interface CharacterGridProps {
    characters: Character[];
    generatingId: string | null;
    onGenerate: (characterId: string) => void;
    onDryRun?: (characterId: string) => void;
    onSelect?: (character: Character) => void;
    // onConfirm removed
    selectedId?: string;
    episodeId?: string; // Add episodeId for import/export
    onRefresh?: () => void; // Add refresh callback
}

export function CharacterGrid({
    characters,
    generatingId,
    onGenerate,
    onDryRun,
    // onConfirm removed
    onSelect,
    selectedId,
    episodeId,
    onRefresh
}: CharacterGridProps) {
    const [showImportExport, setShowImportExport] = useState(false);

    const checkHasImage = (c: Character) => {
        const f = c.defaultForm;
        if (!f) return false;
        return !!(f.faceSheetImageUrl || f.threeViewImageUrl || f.actionPoseImageUrl || f.outfitDesignImageUrl || f.itemDesignImageUrl);
    };

    const readyCount = characters.filter(checkHasImage).length;
    const allReady = characters.length > 0 && readyCount === characters.length;
    const hasAnyImage = characters.some(checkHasImage);

    if (characters.length === 0) {
        return <EmptyState />;
    }

    return (
        <div className="space-y-3">
            {/* 导入/导出按钮 */}
            {episodeId && (
                <div className="flex justify-end">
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
            {showImportExport && episodeId && (
                <div className="border rounded-lg p-4 bg-muted/30">
                    <CharacterImportExport
                        type="episode"
                        id={episodeId}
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

            {characters.length > 0 && !allReady && (
                <div className="h-0.5 w-full bg-muted overflow-hidden rounded-full">
                    <div
                        className="h-full bg-primary/50 transition-all duration-700 ease-out"
                        style={{ width: `${(readyCount / characters.length) * 100}%` }}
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
                        onDryRun={() => onDryRun?.(character.id)}
                        // onConfirm removed
                        onClick={() => onSelect?.(character)}
                    />
                ))}
            </div>

            {/* Status message */}

        </div>
    );
}
