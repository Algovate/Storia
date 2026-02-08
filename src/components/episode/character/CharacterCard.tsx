import React, { useState } from "react";
import { Wand2, Loader2, Play, Pause, Link } from "lucide-react";
import { Button } from "@/components/ui";
import type { Character } from "@/types/episode";
import { cn } from "@/lib/infra/utils";
import { useVoicePreview } from "@/hooks/useVoicePreview";
import { CharacterThumbnail } from "@/components/shared/CharacterThumbnail";
import { RoleBadge } from "@/components/shared/RoleBadge";
import { getCharacterImageUrl, getCharacterDescription } from "@/lib/utils/characterUtils";

interface CharacterCardProps {
    character: Character;
    isGenerating: boolean;
    isSelected?: boolean;
    onGenerate: () => void;
    onDryRun?: () => void;
    onClick?: () => void;
    onPlayVoice?: () => void;
}

export const CharacterCard = React.memo(({
    character,
    isGenerating,
    isSelected = false,
    onGenerate,
    onDryRun,
    onClick,
    onPlayVoice
}: CharacterCardProps) => {
    const [isHovered, setIsHovered] = useState(false);
    const { isPlaying, isLoading, playPreview } = useVoicePreview();

    const imageUrl = getCharacterImageUrl(character);
    const description = getCharacterDescription(character);

    const isPlayingPreview = isPlaying(character.id);
    const isPreviewLoading = isLoading(character.id);

    const handlePlayPreview = async (e: React.MouseEvent) => {
        e.stopPropagation();
        const voiceId = character.voiceConfig?.voiceId;
        if (voiceId) {
            await playPreview(character.id, voiceId);
        }
    };

    const handleGenerate = (e: React.MouseEvent) => {
        e.stopPropagation();
        onGenerate();
    };

    const handleDryRun = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        onDryRun?.();
    };

    return (
        <div
            className={cn(
                "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all",
                "bg-card hover:bg-accent/50",
                isSelected && "ring-2 ring-primary bg-accent/30",
                isHovered && !isSelected && "bg-accent/30"
            )}
            onClick={onClick}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Thumbnail */}
            <CharacterThumbnail
                imageUrl={imageUrl}
                name={character.name}
                size="md"
                iconVariant="single"
            />

            {/* Content */}
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                    <span className="font-medium text-sm truncate">{character.name}</span>
                    {character.seriesCharacterId && (
                        <div
                            className="text-muted-foreground"
                            title={`已关联系列角色\n上次同步: ${character.lastSyncedAt ? new Date(character.lastSyncedAt).toLocaleString() : '未知'}\n同步方向: ${character.lastSyncDirection === 'to-series' ? '提升到系列' : '从系列同步'}`}
                        >
                            <Link className="w-3 h-3" />
                        </div>
                    )}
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
                {/* Voice preview */}
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={handlePlayPreview}
                    disabled={isPreviewLoading || !character.voiceConfig?.voiceId}
                    title={character.voiceConfig?.voiceId ? "试听配音" : "未设置配音"}
                >
                    {isPreviewLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isPlayingPreview ? (
                        <Pause className="w-3.5 h-3.5" />
                    ) : (
                        <Play className={cn("w-3.5 h-3.5", !character.voiceConfig?.voiceId && "opacity-30")} />
                    )}
                </Button>

                {/* Generate */}
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={handleGenerate}
                    onContextMenu={handleDryRun}
                    disabled={isGenerating}
                    title="生成形象 (右键预览)"
                >
                    {isGenerating ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                        <Wand2 className="w-3.5 h-3.5" />
                    )}
                </Button>

            </div>
        </div>
    );
});

CharacterCard.displayName = "CharacterCard";
