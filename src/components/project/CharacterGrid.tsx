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
            {/* Header with progress and batch actions */}
            <div className="flex items-center justify-between gap-4 px-1">
                <div className="flex items-center gap-3">
                    <div className="flex items-baseline gap-1.5">
                        <span className="text-lg font-bold text-primary">{confirmedCount}</span>
                        <span className="text-xs text-muted-foreground">/ {characters.length}</span>
                    </div>
                    <div className="flex-1 min-w-[60px] h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-primary to-primary/80 transition-all duration-300 rounded-full"
                            style={{ width: `${(confirmedCount / characters.length) * 100}%` }}
                        />
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={onBatchGenerate}
                        disabled={isBatchGenerating || characters.every((c) => c.referenceImage?.imageUrl)}
                        className="gap-1.5 h-7"
                    >
                        {isBatchGenerating ? (
                            <>
                                <Loader2 className="h-3 w-3 animate-spin" />
                                生成中
                            </>
                        ) : (
                            <>
                                <Zap className="h-3 w-3" />
                                批量生成
                            </>
                        )}
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={onBatchConfirm}
                        disabled={characters.every((c) => !c.referenceImage?.imageUrl || c.referenceImage?.isConfirmed)}
                        className="gap-1.5 h-7"
                    >
                        <Check className="h-3 w-3" />
                        批量确认
                    </Button>
                </div>
            </div>

            {/* Character cards */}
            <div className={cn(
                "grid gap-4",
                compact ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
            )}>
                {characters.map((character) => {
                    const hasImage = !!character.referenceImage?.imageUrl;
                    const isConfirmed = character.referenceImage?.isConfirmed;
                    const isGenerating = generatingId === character.id;

                    return (
                        <Card
                            key={character.id}
                            className={cn(
                                "overflow-hidden transition-all duration-300",
                                isConfirmed
                                    ? "ring-2 ring-green-500/50 border-green-500/30"
                                    : hasImage
                                        ? "ring-2 ring-yellow-500/50 border-yellow-500/30"
                                        : "border-border"
                            )}
                        >
                            {/* Status Badge */}
                            <div className="absolute top-2 right-2 z-10">
                                {isConfirmed ? (
                                    <Badge className="bg-green-500 text-white text-xs">
                                        <Check className="h-2.5 w-2.5 mr-0.5" />
                                        已确认
                                    </Badge>
                                ) : hasImage ? (
                                    <Badge variant="outline" className="bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/30 text-xs">
                                        待确认
                                    </Badge>
                                ) : null}
                            </div>

                            {/* Image Section */}
                            <div className={cn(
                                "relative bg-gradient-to-br from-muted/50 to-muted overflow-hidden",
                                compact ? "aspect-square" : "aspect-[4/5]"
                            )}>
                                {isGenerating ? (
                                    <div className="absolute inset-0 flex items-center justify-center bg-muted/80">
                                        <div className="text-center">
                                            <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" />
                                            <p className="text-xs text-muted-foreground">生成中...</p>
                                        </div>
                                    </div>
                                ) : hasImage && character.referenceImage?.thumbnailUrl ? (
                                    <div
                                        className="w-full h-full cursor-pointer"
                                        onClick={() => onImageClick?.(character.id)}
                                    >
                                        <Image
                                            src={character.referenceImage.thumbnailUrl}
                                            alt={character.name}
                                            fill
                                            className="object-contain"
                                            sizes="(max-width: 768px) 50vw, 33vw"
                                        />
                                    </div>
                                ) : (
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="text-center p-4">
                                            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-2">
                                                <Wand2 className="h-6 w-6 text-muted-foreground" />
                                            </div>
                                            <p className="text-xs text-muted-foreground">生成角色母图</p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <CardContent className="p-3 space-y-2">
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold text-sm truncate">{character.name}</span>
                                    {character.isMain && (
                                        <Badge variant="default" className="text-[10px] px-1.5 py-0">主角</Badge>
                                    )}
                                </div>
                                {character.description && !compact && (
                                    <p className="text-xs text-muted-foreground line-clamp-2">
                                        {character.description}
                                    </p>
                                )}
                                <div className="flex gap-2 pt-1">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="flex-1 h-7 text-xs"
                                        onClick={() => onGenerate(character.id)}
                                        disabled={isGenerating}
                                    >
                                        {isGenerating ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                        ) : (
                                            <>
                                                <Wand2 className="h-3 w-3 mr-1" />
                                                {hasImage ? "重新生成" : "生成"}
                                            </>
                                        )}
                                    </Button>
                                    {hasImage && !isConfirmed && (
                                        <Button
                                            size="sm"
                                            className="flex-1 h-7 text-xs"
                                            onClick={() => onConfirm(character.id)}
                                        >
                                            <Check className="h-3 w-3 mr-1" />
                                            确认
                                        </Button>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            {/* Warning if not all confirmed */}
            {!allConfirmed && characters.length > 0 && (
                <div className="p-3 rounded-lg bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-800 text-center">
                    <p className="text-xs text-yellow-700 dark:text-yellow-300">
                        请为所有角色生成并确认母图后继续
                    </p>
                </div>
            )}
        </div>
    );
}
