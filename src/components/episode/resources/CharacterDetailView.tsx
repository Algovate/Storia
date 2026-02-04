
import React from "react";
import type { Character, SeriesCharacter } from "@/types/episode";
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

    // Check if linked to series character
    const isLinked = !!(character as Character).seriesCharacterId;

    return (
        <ResourceDetailLayout
            title={character.name}
            description={character.description}
            isLinked={isLinked}
            onEdit={onEdit}
            showImageSection={false}
            extraHeaderBadge={character.storyRole ? (
                <Badge variant="secondary" className="text-[10px] px-1.5 h-4.5 font-normal bg-primary/10 text-primary border-none whitespace-nowrap">
                    {getRoleLabel(character.storyRole)}
                </Badge>
            ) : null}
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
