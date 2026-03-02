
import React from "react";
import type { Character, SeriesCharacter } from "@/types/episode";
import { cn } from "@/lib/infra/utils";
import { Badge } from "@/components/ui/Badge";
import { ResourceDetailLayout } from "./ResourceDetailLayout";
import { BaseCharacterInfo, BaseCharacterImageGallery } from "@/components/shared/resource/character";
import { getRoleLabel } from "@/components/shared/resource/character/constants";

interface ReferenceImageDisplay {
    id: string;
    imageUrl: string;
    thumbnailUrl: string | null;
    imageType: string;
    createdAt?: Date;
}

interface CharacterDetailViewProps {
    character: Character | SeriesCharacter;
    onImageClick?: (images: ReferenceImageDisplay[], index: number, title: string) => void;
    onEdit?: () => void;
}

export function CharacterDetailView({ character, onImageClick, onEdit }: CharacterDetailViewProps) {
    // Only Episode-level characters have forms
    const forms = (character as Character).forms;
    const defaultFormId = (character as Character).defaultFormId;
    const defaultForm = (character as Character).defaultForm;

    const [selectedFormId, setSelectedFormId] = React.useState<string | null>(defaultFormId || null);

    // Ensure selectedFormId is valid
    React.useEffect(() => {
        if (!selectedFormId && defaultFormId) {
            setSelectedFormId(defaultFormId);
        } else if (!selectedFormId && forms && forms.length > 0) {
            // Fallback to first form if no default
            setSelectedFormId(forms[0].id);
        }
    }, [defaultFormId, forms, selectedFormId]);

    // Determine the current form to display
    const currentForm = forms?.find(f => f.id === selectedFormId) || defaultForm || undefined;
    const displayDescription = currentForm?.description || character.description;

    // Check if linked to series character
    const isLinked = !!(character as Character).seriesCharacterId;

    const [isPlaying, setIsPlaying] = React.useState(false);
    const audioRef = React.useRef<HTMLAudioElement | null>(null);

    const handlePlayVoice = async () => {
        if (isPlaying && audioRef.current) {
            audioRef.current.pause();
            setIsPlaying(false);
            return;
        }

        const voiceId = character.voiceConfig?.voiceId;
        if (!voiceId) return;

        try {
            const response = await fetch("/api/voice/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ voiceId }),
            });

            if (!response.ok) throw new Error("Failed to generate preview");

            const blob = await response.blob();
            const audio = new Audio(URL.createObjectURL(blob));

            audio.onended = () => {
                setIsPlaying(false);
                audioRef.current = null;
            };

            audioRef.current = audio;
            await audio.play();
            setIsPlaying(true);
        } catch (error) {
            console.error("Preview failed:", error);
        }
    };

    return (
        <ResourceDetailLayout
            title={character.name}
            description={displayDescription}
            isLinked={isLinked}
            onEdit={onEdit}
            showImageSection={false}
            extraHeaderBadge={
                <div className="flex items-center gap-2">
                    {character.storyRole && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 h-4.5 font-normal bg-primary/10 text-primary border-none whitespace-nowrap">
                            {getRoleLabel(character.storyRole)}
                        </Badge>
                    )}
                    <Badge
                        variant="outline"
                        className={cn(
                            "text-[10px] px-1.5 h-4.5 font-normal flex items-center gap-1",
                            character.voiceConfig?.voiceId
                                ? "cursor-pointer hover:bg-muted"
                                : "opacity-50 cursor-not-allowed text-muted-foreground"
                        )}
                        onClick={(e) => {
                            e.stopPropagation();
                            if (character.voiceConfig?.voiceId) {
                                handlePlayVoice();
                            }
                        }}
                    >
                        {isPlaying ? "⏹ 停止" : (character.voiceConfig?.voiceId ? "▶ 试听" : "未配置")}
                    </Badge>
                </div>
            }
        >
            {/* Use shared image gallery component */}
            <BaseCharacterImageGallery
                character={character}
                forms={forms}
                selectedFormId={selectedFormId}
                onFormSelect={setSelectedFormId}
                onImageClick={onImageClick}
            />

            {/* Use shared character info component */}
            <BaseCharacterInfo
                character={character}
                currentForm={currentForm}
                mode="full"
            />
        </ResourceDetailLayout>
    );
}
