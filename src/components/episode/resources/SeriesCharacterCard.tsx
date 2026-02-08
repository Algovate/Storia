import React, { useState } from "react";
import { Check, ArrowDownToLine, Play, Pause, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { SeriesCharacter } from "@/types/episode";
import { cn } from "@/lib/infra/utils";
import { CharacterThumbnail } from "@/components/shared/CharacterThumbnail";
import { RoleBadge } from "@/components/shared/RoleBadge";
import { getCharacterImageUrl, getCharacterDescription } from "@/lib/utils/characterUtils";

interface SeriesCharacterCardProps {
    character: SeriesCharacter;
    isUsed: boolean;
    isSelected: boolean;
    onSelect: (character: SeriesCharacter) => void;
    onUseCharacter: (character: SeriesCharacter) => void;
    onPlayPreview: (character: SeriesCharacter, e: React.MouseEvent) => void;
    playingId: string | null;
    loadingPreviewId: string | null;
}

export const SeriesCharacterCard = React.memo(({
    character,
    isUsed,
    isSelected,
    onSelect,
    onUseCharacter,
    onPlayPreview,
    playingId,
    loadingPreviewId
}: SeriesCharacterCardProps) => {
    const [isHovered, setIsHovered] = useState(false);

    const imageUrl = getCharacterImageUrl(character);
    const description = getCharacterDescription(character);

    return (
        <div
            className={cn(
                "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all",
                "bg-card hover:bg-accent/50",
                isSelected && "ring-2 ring-primary bg-accent/30",
                isHovered && !isSelected && "bg-accent/30"
            )}
            onClick={() => onSelect(character)}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Thumbnail */}
            <CharacterThumbnail
                imageUrl={imageUrl}
                name={character.name}
                size="md"
                iconVariant="multiple"
                overlay={isUsed && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center z-10 pointer-events-none">
                        <div className="bg-green-500 rounded-full p-1">
                            <Check className="w-3 h-3 text-white" />
                        </div>
                    </div>
                )}
            />

            {/* Content */}
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                    <span className="font-medium text-sm truncate">{character.name}</span>
                    {character.storyRole && (
                        <RoleBadge role={character.storyRole} />
                    )}
                </div>
                <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {description}
                </p>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1 flex-shrink-0">
                {/* Voice preview - always show */}
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={(e) => onPlayPreview(character, e)}
                    disabled={loadingPreviewId === character.id || !character.voiceConfig?.voiceId}
                    title={character.voiceConfig?.voiceId ? "试听配音" : "未设置配音"}
                >
                    {loadingPreviewId === character.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : playingId === character.id ? (
                        <Pause className="w-3.5 h-3.5" />
                    ) : (
                        <Play className={cn("w-3.5 h-3.5", !character.voiceConfig?.voiceId && "opacity-30")} />
                    )}
                </Button>

                {/* Use character button or check - conditional */}
                {!isUsed ? (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={(e) => {
                            e.stopPropagation();
                            onUseCharacter(character);
                        }}
                        title="引入到本集"
                    >
                        <ArrowDownToLine className="w-3.5 h-3.5" />
                    </Button>
                ) : (
                    <div className="h-7 w-7 flex items-center justify-center">
                        <Check className="w-4 h-4 text-green-600" />
                    </div>
                )}
            </div>
        </div>
    );
});

SeriesCharacterCard.displayName = "SeriesCharacterCard";
