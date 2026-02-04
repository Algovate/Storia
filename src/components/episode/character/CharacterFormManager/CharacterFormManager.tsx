"use client";

import { Card, CardContent, Button, Badge, ScrollArea } from "@/components/ui";
import { Plus } from "lucide-react";
import { FormCard } from "@/components/shared/resource/character/form-card/FormCard";
import type { Character, CharacterForm } from "@/types/episode";
import { useCharacterFormManagement } from "@/components/shared/resource/character/hooks/useCharacterFormManagement";

interface CharacterFormManagerProps {
    character: Character;
    episodeId: string;
    onFormsChange?: (forms: CharacterForm[]) => void;
}

export function CharacterFormManager({
    character,
    episodeId,
    onFormsChange
}: CharacterFormManagerProps) {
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
    } = useCharacterFormManagement<CharacterForm>({
        character,
        baseApiUrl: `/api/episodes/${episodeId}/characters/${character.id}`,
        onFormsChange
    });

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-sm font-medium">角色形态</h3>
                    <p className="text-xs text-muted-foreground mt-1">
                        为角色创建多个视觉形态（如变形前/变形后）
                    </p>
                </div>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleCreateForm}
                    disabled={isCreating}
                >
                    <Plus className="h-4 w-4 mr-1" />
                    添加形态
                </Button>
            </div>

            {forms.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground border border-dashed rounded-lg">
                    <p>暂无形态，点击&ldquo;添加形态&rdquo;创建第一个形态</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {forms.map((form) => (
                        <FormCard
                            key={form.id}
                            form={form}
                            isDefault={form.id === activeDefaultId}
                            characterId={character.id}
                            episodeId={episodeId}
                            isEditing={editingFormId === form.id}
                            isSaving={isSaving}
                            canDelete={forms.length > 1}
                            onEdit={() => setEditingFormId(form.id)}
                            onCancel={() => setEditingFormId(null)}
                            onSave={(updates) => handleUpdateForm(form.id, updates)}
                            onDelete={() => handleDeleteForm(form.id)}
                            onSetDefault={() => handleSetDefault(form.id)}
                            generateApiUrl={`/api/episodes/${episodeId}/characters/${character.id}/reference`}
                            formsApiBaseUrl={`/api/episodes/${episodeId}/characters/${character.id}/forms`}
                            onImageUpdate={(images) => handleImageUpdate(form.id, images)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
