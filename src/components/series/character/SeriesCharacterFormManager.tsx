"use client";

import React from "react";
import { Button } from "@/components/ui";
import { Plus } from "lucide-react";
import type { SeriesCharacter, SeriesCharacterForm, CharacterForm } from "@/types/episode";
import { FormCard } from "@/components/shared/resource/character/form-card/FormCard";
import { useCharacterFormManagement } from "@/components/shared/resource/character/hooks/useCharacterFormManagement";

interface SeriesCharacterFormManagerProps {
    character: SeriesCharacter;
    onFormsChange: (forms: SeriesCharacterForm[]) => void;
}

export function SeriesCharacterFormManager({
    character,
    onFormsChange,
}: SeriesCharacterFormManagerProps) {
    const {
        forms,
        activeDefaultId,
        editingFormId,
        isCreating,
        isSaving,
        setEditingFormId,
        handleCreateForm,
        handleUpdateForm,
        handleDeleteForm,
        handleSetDefault,
        handleImageUpdate
    } = useCharacterFormManagement<SeriesCharacterForm>({
        character,
        baseApiUrl: `/api/series/${character.seriesId}/characters/${character.id}`,
        onFormsChange
    });

    // Deduplicate forms by ID to prevent key warnings
    const uniqueForms = React.useMemo(() => {
        const seen = new Set<string>();
        return forms.filter(form => {
            if (seen.has(form.id)) return false;
            seen.add(form.id);
            return true;
        });
    }, [forms]);

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">角色形态管理</h3>
                <Button
                    size="sm"
                    onClick={handleCreateForm}
                    disabled={isCreating}
                    className="h-8"
                >
                    <Plus className="h-3.5 w-3.5 mr-1.5" />
                    添加形态
                </Button>
            </div>

            <div className="space-y-3">
                {uniqueForms.map((form) => (
                    <FormCard
                        key={form.id}
                        form={form as unknown as CharacterForm}
                        isDefault={form.id === activeDefaultId}
                        generateApiUrl={`/api/series/${character.seriesId}/characters/${character.id}/reference`}
                        formsApiBaseUrl={`/api/series/${character.seriesId}/characters/${character.id}/forms`}
                        isEditing={editingFormId === form.id}
                        isSaving={isSaving}
                        canDelete={forms.length > 1}
                        onEdit={() => setEditingFormId(form.id)}
                        onCancel={() => setEditingFormId(null)}
                        onSave={(updates) => handleUpdateForm(form.id, updates)}
                        onDelete={() => handleDeleteForm(form.id)}
                        onSetDefault={() => handleSetDefault(form.id)}
                        onImageUpdate={(images) => handleImageUpdate(form.id, images)}
                    />
                ))}
            </div>
        </div>
    );
}
