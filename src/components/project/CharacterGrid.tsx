"use client";

import Image from "next/image";
import { Button, Card, CardContent, Badge } from "@/components/ui";
import { Loader2, Check, Wand2, Zap, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface Character {
    id: string;
    name: string;
    description?: string;
    appearance?: string;
    clothing?: string;
    colors?: string;
    isMain?: boolean;
    referenceImage?: {
        imageUrl?: string;
        thumbnailUrl?: string;
        isConfirmed?: boolean;
    } | null;
}

interface CharacterGridProps {
    characters: Character[];
    generatingId: string | null;
    onGenerate: (characterId: string) => void;
    onConfirm: (characterId: string) => void;
    onBatchGenerate: () => void;
    onBatchConfirm: () => void;
    isBatchGenerating?: boolean;
    onImageClick?: (characterId: string) => void;
    compact?: boolean;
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
    compact = false,
}: CharacterGridProps) {
    const confirmedCount = characters.filter((c) => c.referenceImage?.isConfirmed).length;
    const allConfirmed = characters.length > 0 && characters.every((c) => c.referenceImage?.isConfirmed);

    if (characters.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                    <Users className="h-8 w-8 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">
                    解析故事后自动识别角色
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Header with stats */}
            <div className="flex items-center justify-between px-1">
                <div className="flex items-baseline gap-2">
                    <span className="text-sm font-medium text-foreground">角色列表</span>
                    <span className="text-xs text-muted-foreground">{confirmedCount} / {characters.length} 已确认</span>
                </div>

                <div className="flex gap-1">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        onClick={onBatchGenerate}
                        disabled={isBatchGenerating || characters.every((c) => c.referenceImage?.imageUrl)}
                        title="批量生成"
                    >
                        {isBatchGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        onClick={onBatchConfirm}
                        disabled={characters.every((c) => !c.referenceImage?.imageUrl || c.referenceImage?.isConfirmed)}
                        title="批量确认"
                    >
                        <Check className="h-3.5 w-3.5" />
                    </Button>
                </div>
            </div>

            {/* Grid */}
            <div className={cn(
                "grid gap-3",
                compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
            )}>
                {characters.map((character) => {
                    const hasImage = !!character.referenceImage?.imageUrl;
                    const isConfirmed = character.referenceImage?.isConfirmed;
                    const isGenerating = generatingId === character.id;

                    return (
                        <div
                            key={character.id}
                            className="group relative aspect-square rounded-xl overflow-hidden border bg-muted/30 hover:border-primary/50 transition-all duration-300 shadow-sm hover:shadow-md"
                        >
                            {/* Image Layer */}
                            {hasImage && character.referenceImage?.thumbnailUrl ? (
                                <Image
                                    src={character.referenceImage.thumbnailUrl}
                                    alt={character.name}
                                    fill
                                    className={cn(
                                        "object-cover transition-transform duration-500 group-hover:scale-110",
                                        !isConfirmed && "grayscale-[0.3]"
                                    )}
                                    sizes="(max-width: 768px) 50vw, 33vw"
                                    onClick={() => onImageClick?.(character.id)}
                                />
                            ) : (
                                <div className="absolute inset-0 flex items-center justify-center bg-muted/50">
                                    {isGenerating ? (
                                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                                    ) : (
                                        <Users className="h-8 w-8 text-muted-foreground/30" />
                                    )}
                                </div>
                            )}

                            {/* Status Indicator (Top Right) */}
                            <div className="absolute top-2 right-2 z-20">
                                {isConfirmed ? (
                                    <div className="h-2 w-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
                                ) : hasImage ? (
                                    <div className="h-2 w-2 rounded-full bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.6)] animate-pulse" />
                                ) : null}
                            </div>

                            {/* Overlay Controls (Hover) */}
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-2 z-20 backdrop-blur-[1px]">
                                <Button
                                    size="icon"
                                    variant="secondary"
                                    className="h-8 w-8 rounded-full shadow-lg"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onGenerate(character.id);
                                    }}
                                    disabled={isGenerating}
                                    title={hasImage ? "重新生成" : "生成头像"}
                                >
                                    {isGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                                </Button>
                                {hasImage && !isConfirmed && (
                                    <Button
                                        size="icon"
                                        variant="default"
                                        className="h-8 w-8 rounded-full shadow-lg bg-green-600 hover:bg-green-700 text-white"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onConfirm(character.id);
                                        }}
                                        title="确认设定"
                                    >
                                        <Check className="h-3.5 w-3.5" />
                                    </Button>
                                )}
                            </div>

                            {/* Text Detail Overlay (Bottom) */}
                            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent z-10 pointer-events-none">
                                <div className="flex items-end justify-between">
                                    <div className="min-w-0">
                                        <h4 className="text-white font-semibold text-xs leading-none truncate mb-0.5 text-shadow-sm">
                                            {character.name}
                                        </h4>
                                        {character.isMain && (
                                            <span className="text-[10px] text-white/70 font-medium bg-white/10 px-1.5 rounded-sm inline-block backdrop-blur-sm">
                                                主角
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {!allConfirmed && characters.length > 0 && (
                <p className="text-xs text-center text-muted-foreground mt-2">
                    完成所有角色确认以解锁下一步
                </p>
            )}
        </div>
    );
}
