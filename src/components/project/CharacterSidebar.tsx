"use client";

import { Sidebar } from "./Sidebar";
import { EmptyState } from "./EmptyState";
import { CharacterGrid } from "./CharacterGrid";
import { Check, ChevronLeft, Plus, Users, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { useCharacters } from "@/hooks/useCharacters";

interface CharacterSidebarProps {
    characters: ReturnType<typeof useCharacters>;
    hasParsed: boolean;
    onImageClick: (characterId: string) => void;
    ttsModel?: string;
    onCollapse?: () => void;
}

export function CharacterSidebar({ characters, hasParsed, onImageClick, ttsModel, onCollapse }: CharacterSidebarProps) {
    const confirmedCount = characters.characters.filter((c) => c.referenceImage?.isConfirmed).length;
    const allConfirmed = characters.characters.length > 0
        && characters.characters.every((c) => c.referenceImage?.isConfirmed);
    const hasAnyImage = characters.characters.some((c) => c.referenceImage?.imageUrl);
    const allHaveImages = characters.characters.every((c) => c.referenceImage?.imageUrl);

    return (
        <Sidebar
            width="w-[360px]"
            header={{
                icon: Users,
                title: "角色列表",
                badge: characters.badge,
                actions: (
                    <div className="flex items-center gap-1.5">
                        <span className="hidden sm:flex items-center gap-1 rounded-full border border-border/70 bg-background/70 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            <span className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                allConfirmed ? "bg-green-500" : "bg-primary/70"
                            )} />
                            {confirmedCount}/{characters.characters.length}
                        </span>
                        <button
                            type="button"
                            onClick={characters.handleAddCharacter}
                            className="h-7 w-7 rounded-full border border-border/60 bg-background/80 text-muted-foreground shadow-sm hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                            aria-label="添加新角色"
                            title="添加新角色"
                        >
                            <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={!allHaveImages ? characters.handleBatchGenerate : characters.handleBatchConfirm}
                            disabled={
                                (!allHaveImages && characters.isBatchGenerating)
                                || (allHaveImages && (!hasAnyImage || allConfirmed))
                            }
                            className={cn(
                                "h-7 px-2 rounded-full border border-border/60 text-[10px] shadow-sm transition-colors flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed",
                                !allHaveImages
                                    ? "bg-background/80 text-muted-foreground hover:text-foreground hover:bg-background"
                                    : hasAnyImage && !allConfirmed
                                        ? "bg-green-500/10 text-green-700 hover:bg-green-500/20"
                                        : "bg-background/80 text-muted-foreground hover:text-foreground hover:bg-background"
                            )}
                            aria-label={!allHaveImages ? "全部生成" : "全部确认"}
                            title={!allHaveImages ? "全部生成" : "全部确认"}
                        >
                            {!allHaveImages ? (
                                <Zap className="h-3.5 w-3.5" />
                            ) : (
                                <Check className="h-3.5 w-3.5" />
                            )}
                            <span className="hidden sm:inline">
                                {!allHaveImages ? "全部生成" : "全部确认"}
                            </span>
                        </button>
                        {onCollapse && (
                            <button
                                type="button"
                                onClick={onCollapse}
                                className="h-7 w-7 rounded-full border border-border/60 bg-background/80 text-muted-foreground shadow-sm hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                                aria-label="收起角色列表"
                                title="收起角色列表"
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                ),
            }}
        >
            {!hasParsed ? (
                <EmptyState
                    icon={Users}
                    message="解析故事后自动生成角色"
                />
            ) : (
                <CharacterGrid
                    characters={characters.characters}
                    generatingId={characters.generatingRef}
                    onGenerate={characters.handleGenerateReference}
                    onConfirm={characters.handleConfirmReference}
                    onBatchGenerate={characters.handleBatchGenerate}
                    onBatchConfirm={characters.handleBatchConfirm}
                    isBatchGenerating={characters.isBatchGenerating}
                    onImageClick={onImageClick}
                    onCharacterUpdate={characters.handleCharacterUpdate}
                    onAddCharacter={characters.handleAddCharacter}
                    compact={true}
                    ttsModel={ttsModel}
                />
            )}
        </Sidebar>
    );
}
