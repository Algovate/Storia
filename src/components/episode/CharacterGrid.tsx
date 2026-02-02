"use client";

import { useState } from "react";
import { cn } from "@/lib/infra/utils";
import type { Character } from "@/types/episode";
import { CharacterCard } from "./character/CharacterCard";
import { EmptyState } from "./character/EmptyState";
import { Button } from "@/components/ui/Button";
import { FileDown, Wand2 } from "lucide-react";
import { CharacterImportExport } from "@/components/character/CharacterImportExport";
import { Input } from "@/components/ui/Input";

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
    onExtract?: (hints?: string[]) => void; // Add extract callback
    isExtracting?: boolean; // Add extracting state
}

export function CharacterGrid({
    characters,
    generatingId,
    onGenerate,
    onDryRun,
    onSelect,
    selectedId,
    episodeId,
    onRefresh,
    onExtract,
    isExtracting
}: CharacterGridProps) {
    const [showImportExport, setShowImportExport] = useState(false);
    const [extractHints, setExtractHints] = useState("");

    const readyCount = characters.filter(checkHasImage).length;
    const allReady = characters.length > 0 && readyCount === characters.length;

    if (characters.length === 0) {
        return <EmptyState />;
    }

    return (
        <div className="space-y-3">
            {/* Toolbar */}
            <div className="flex justify-between items-center bg-muted/20 p-2 rounded-lg border border-border/50">
                <div className="flex items-center gap-2">
                    <Input
                        value={extractHints}
                        onChange={(e) => setExtractHints(e.target.value)}
                        placeholder="提取提示（如角色名，可选）"
                        className="h-8 text-xs w-48 bg-background/50"
                        disabled={isExtracting}
                    />
                    <Button
                        size="sm"
                        variant="default"
                        onClick={() => {
                            const hints = extractHints.split(/[，,]/).map(s => s.trim()).filter(Boolean);
                            onExtract?.(hints.length > 0 ? hints : undefined);
                        }}
                        disabled={isExtracting}
                        className="bg-purple-600 hover:bg-purple-500 text-white"
                    >
                        {isExtracting ? (
                            <div className="mr-2 h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        ) : (
                            <Wand2 className="mr-2 h-3.5 w-3.5" />
                        )}
                        {isExtracting ? "正在提取..." : "补充提取"}
                    </Button>

                </div>

                {episodeId && (
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setShowImportExport(!showImportExport)}
                        className="text-muted-foreground hover:text-foreground"
                    >
                        <FileDown className="mr-2 h-3.5 w-3.5" />
                        {showImportExport ? "收起" : "导入/导出"}
                    </Button>
                )}
            </div>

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
                        onClick={() => onSelect?.(character)}
                    />
                ))}
            </div>

            {/* Status message */}

        </div>
    );
}

function checkHasImage(c: Character) {
    const f = c.defaultForm;
    if (!f) return false;
    return !!(f.faceSheetImageUrl || f.threeViewImageUrl || f.actionPoseImageUrl || f.outfitDesignImageUrl || f.itemDesignImageUrl);
}
