"use client";

import { useState } from "react";
import { Sidebar } from "./Sidebar";
import { EmptyState } from "./EmptyState";
import { CharacterGrid } from "./CharacterGrid";
import { Check, ChevronLeft, Plus, Users, Zap, X, Loader2 } from "lucide-react";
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
    const [showNameInput, setShowNameInput] = useState(false);
    const [newCharacterName, setNewCharacterName] = useState("");
    const [isAddingCharacter, setIsAddingCharacter] = useState(false);

    const confirmedCount = characters.characters.filter((c) => c.referenceImages?.some(img => img.isConfirmed)).length;
    const allConfirmed = characters.characters.length > 0
        && characters.characters.every((c) => c.referenceImages?.some(img => img.isConfirmed));
    const hasAnyImage = characters.characters.some((c) => (c.referenceImages?.length ?? 0) > 0);
    const allHaveImages = characters.characters.every((c) => (c.referenceImages?.length ?? 0) > 0);

    const handleOpenNameInput = () => {
        setNewCharacterName("");
        setShowNameInput(true);
    };

    const handleSubmitNewCharacter = async () => {
        if (!newCharacterName.trim()) return;
        setIsAddingCharacter(true);
        try {
            await characters.handleAddCharacter(newCharacterName.trim());
            setShowNameInput(false);
            setNewCharacterName("");
        } finally {
            setIsAddingCharacter(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !isAddingCharacter) {
            handleSubmitNewCharacter();
        } else if (e.key === "Escape") {
            setShowNameInput(false);
        }
    };

    const isBatchGenerating = !allHaveImages && characters.isBatchGenerating;
    const actionLabel = !allHaveImages
        ? (isBatchGenerating ? "生成中..." : "全部生成")
        : "全部确认";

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
                            onClick={handleOpenNameInput}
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
                            aria-label={actionLabel}
                            title={actionLabel}
                        >
                            {!allHaveImages ? (
                                isBatchGenerating ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Zap className="h-3.5 w-3.5" />
                                )
                            ) : (
                                <Check className="h-3.5 w-3.5" />
                            )}
                            <span className="hidden sm:inline">
                                {actionLabel}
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
            {/* Name input dialog */}
            {showNameInput && (
                <div className="mb-3 p-3 rounded-lg border border-primary/30 bg-primary/5">
                    <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-medium text-foreground">输入角色名称</span>
                        <span className="text-[10px] text-muted-foreground">(AI 将从故事中提取角色信息)</span>
                    </div>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={newCharacterName}
                            onChange={(e) => setNewCharacterName(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="如：李雷、韩梅梅..."
                            className="flex-1 h-8 px-3 text-sm rounded-md border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/50"
                            autoFocus
                            disabled={isAddingCharacter}
                        />
                        <button
                            type="button"
                            onClick={handleSubmitNewCharacter}
                            disabled={!newCharacterName.trim() || isAddingCharacter}
                            className="h-8 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                        >
                            {isAddingCharacter ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Plus className="h-3.5 w-3.5" />
                            )}
                            添加
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowNameInput(false)}
                            className="h-8 w-8 rounded-md border border-border text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center"
                            disabled={isAddingCharacter}
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
            )}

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
                    onRevertToConfirmed={characters.handleRevertToConfirmed}
                    onAddCharacter={handleOpenNameInput}
                    compact={true}
                    ttsModel={ttsModel}
                />
            )}
        </Sidebar>
    );
}
