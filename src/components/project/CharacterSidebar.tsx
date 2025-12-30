"use client";

import { Sidebar } from "./Sidebar";
import { EmptyState } from "./EmptyState";
import { CharacterGrid } from "./CharacterGrid";
import { ChevronLeft, Users } from "lucide-react";
import type { useCharacters } from "@/hooks/useCharacters";

interface CharacterSidebarProps {
    characters: ReturnType<typeof useCharacters>;
    hasParsed: boolean;
    onImageClick: (characterId: string) => void;
    ttsModel?: string;
    onCollapse?: () => void;
}

export function CharacterSidebar({ characters, hasParsed, onImageClick, ttsModel, onCollapse }: CharacterSidebarProps) {
    return (
        <Sidebar
            width="w-[360px]"
            header={{
                icon: Users,
                title: "角色列表",
                badge: characters.badge,
                actions: onCollapse ? (
                    <button
                        type="button"
                        onClick={onCollapse}
                        className="h-7 w-7 rounded-md border border-border/60 bg-background/70 text-muted-foreground hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                        aria-label="收起角色列表"
                        title="收起角色列表"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                ) : null,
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
                    compact={true}
                    ttsModel={ttsModel}
                />
            )}
        </Sidebar>
    );
}
