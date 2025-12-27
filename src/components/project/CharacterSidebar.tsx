"use client";

import { Sidebar } from "./Sidebar";
import { EmptyState } from "./EmptyState";
import { CharacterGrid } from "./CharacterGrid";
import { Users } from "lucide-react";
import type { useCharacters } from "@/hooks/useCharacters";

interface CharacterSidebarProps {
    characters: ReturnType<typeof useCharacters>;
    hasParsed: boolean;
    onImageClick: (characterId: string) => void;
}

export function CharacterSidebar({ characters, hasParsed, onImageClick }: CharacterSidebarProps) {
    return (
        <Sidebar
            width="w-[360px]"
            header={{
                icon: Users,
                title: "角色列表",
                badge: characters.badge,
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
                />
            )}
        </Sidebar>
    );
}

