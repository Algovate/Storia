import { useState, useEffect } from "react";
import type { Character, CharacterForm } from "@/types/episode";

export type FormReferenceImages = {
    three_view: string | null;
    sheet: string | null;
    item_design: string | null;
    action_pose: string | null;
    outfit_design: string | null;
};

interface UseCharacterFormsProps {
    character: Character;
    episodeId: string;
    onFormsChange?: (forms: CharacterForm[]) => void;
}

export function useCharacterForms({
    character,
    episodeId,
    onFormsChange
}: UseCharacterFormsProps) {
    const [forms, setForms] = useState<CharacterForm[]>(character.forms || []);
    const [activeDefaultId, setActiveDefaultId] = useState<string | null>(
        character.defaultFormId || (forms.length > 0 ? forms[0].id : null)
    );
    const [editingFormId, setEditingFormId] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (character.forms) {
            setForms(character.forms);
        }
        if (character.defaultFormId) {
            setActiveDefaultId(character.defaultFormId);
        }
    }, [character.forms, character.defaultFormId]);

    const handleCreateForm = async () => {
        setIsCreating(true);
        // Generate unique name
        let name = "新形态";
        let counter = 1;
        while (forms.some(f => f.name === name)) {
            counter++;
            name = `新形态 ${counter}`;
        }

        const isFirstForm = forms.length === 0;

        try {
            const response = await fetch(
                `/api/episodes/${episodeId}/characters/${character.id}/forms`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        name,
                        description: "",
                        appearance: character.appearance || "待补充",
                        clothing: character.clothing || "待补充",
                        colors: character.colors || "待补充",
                        isDefault: isFirstForm, // Use local check
                        order: forms.length,
                    }),
                }
            );

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.message || "Failed to create form");
            }

            const newForm = await response.json();
            const updatedForms = [...forms, newForm];
            setForms(updatedForms);

            if (isFirstForm) {
                setActiveDefaultId(newForm.id);
            }

            onFormsChange?.(updatedForms);
        } catch (error) {
            console.error("Failed to create form:", error);
            alert(error instanceof Error ? error.message : "Failed to create form");
        } finally {
            setIsCreating(false);
        }
    };

    const handleUpdateForm = async (formId: string, updates: Partial<CharacterForm> & { isDefault?: boolean }) => {
        setIsSaving(true);
        try {
            const response = await fetch(
                `/api/episodes/${episodeId}/characters/${character.id}/forms/${formId}`,
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(updates),
                }
            );

            if (!response.ok) throw new Error("Failed to update form");

            const updatedForm = await response.json();

            // If setting as default, update local activeDefaultId
            if (updates.isDefault) {
                setActiveDefaultId(formId);
            }

            // Sync forms list
            const newFormsList = forms.map(f => f.id === formId ? updatedForm : f);

            setForms(newFormsList);
            onFormsChange?.(newFormsList);
            setEditingFormId(null);
        } catch (error) {
            console.error("Failed to update form:", error);
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteForm = async (formId: string) => {
        if (!confirm("确定要删除这个形态吗？")) return;

        try {
            const response = await fetch(
                `/api/episodes/${episodeId}/characters/${character.id}/forms/${formId}`,
                {
                    method: "DELETE",
                }
            );

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.message || data.error || "Failed to delete form");
            }

            const updatedForms = forms.filter(f => f.id !== formId);

            // Check against activeDefaultId
            const wasDefault = formId === activeDefaultId;

            if (wasDefault && updatedForms.length > 0) {
                const newDefaultId = updatedForms[0].id;
                await handleUpdateForm(newDefaultId, { isDefault: true }); // Sync to server & local
                // Note: handleUpdateForm above will update activeDefaultId
                // But since we await it, we can assume it's done. 
                // However, handleUpdateForm uses state 'forms' which might be stale inside async if not careful.
                // Actually handleUpdateForm updates state.

                // For safety in this local scope logic:
                setActiveDefaultId(newDefaultId);
            } else if (wasDefault && updatedForms.length === 0) {
                setActiveDefaultId(null);
            }

            setForms(updatedForms);
            onFormsChange?.(updatedForms);
        } catch (error) {
            console.error("Failed to delete form:", error);
            alert(error instanceof Error ? error.message : "Failed to delete form");
        }
    };

    const handleSetDefault = async (formId: string) => {
        await handleUpdateForm(formId, { isDefault: true });
    };

    const handleImageUpdate = (formId: string, newImages: FormReferenceImages) => {
        const updatedForms = forms.map(f => f.id === formId ? {
            ...f,
            threeViewImageUrl: newImages.three_view,
            faceSheetImageUrl: newImages.sheet,
            itemDesignImageUrl: newImages.item_design,
            actionPoseImageUrl: newImages.action_pose,
            outfitDesignImageUrl: newImages.outfit_design,
            updatedAt: new Date()
        } : f);
        setForms(updatedForms);
        onFormsChange?.(updatedForms);
    };

    return {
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
    };
}
