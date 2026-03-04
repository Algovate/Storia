import { useState, useEffect } from "react";
import type { FormReferenceImages } from "@/types/episode";

// Generic interface for Character (Episode or Series)
interface CharacterLike {
    id: string;
    forms?: Array<any> | null; // Use any or a generic type that covers both form types
    defaultFormId?: string | null;
    appearance?: string | null;
    clothing?: string | null;
    colors?: string | null;
    personality?: string | null;
    [key: string]: any;
}

// Ensure the form type covers fields we update
interface FormLike {
    id: string;
    name: string;
    description?: string | null;
    appearance: string;
    clothing: string;
    colors: string;
    // isDefault: boolean; // Removed to support CharacterForm (which lacks this prop in type)
    order: number;
    threeViewImageUrl?: string | null;
    faceSheetImageUrl?: string | null;
    updatedAt?: Date | string;
    [key: string]: any;
}

interface UseCharacterFormManagementProps<T extends FormLike> {
    character: CharacterLike;
    baseApiUrl: string; // e.g. /api/episodes/123/characters/456 OR /api/series/123/characters/456
    onFormsChange?: (forms: T[]) => void;
}

export function useCharacterFormManagement<T extends FormLike>({
    character,
    baseApiUrl,
    onFormsChange
}: UseCharacterFormManagementProps<T>) {
    const [forms, setForms] = useState<T[]>(character.forms as T[] || []);
    const [activeDefaultId, setActiveDefaultId] = useState<string | null>(
        character.defaultFormId || (forms.length > 0 ? forms[0].id : null)
    );
    const [editingFormId, setEditingFormId] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (character.forms) {
            setForms(character.forms as T[]);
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
                `${baseApiUrl}/forms`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        name,
                        description: "",
                        appearance: character.appearance || "待补充",
                        clothing: character.clothing || "待补充",
                        colors: character.colors || "待补充",
                        personality: character.personality || "",
                        order: forms.length,
                    }),
                }
            );

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.message || "Failed to create form");
            }

            const data = await response.json();
            const newForm = data.form || data; // Extract form from response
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

    const handleUpdateForm = async (formId: string, updates: Partial<T>) => {
        setIsSaving(true);
        try {
            const response = await fetch(
                `${baseApiUrl}/forms/${formId}`,
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(updates),
                }
            );

            if (!response.ok) throw new Error("Failed to update form");

            const data = await response.json();
            const updatedForm = data.form || data; // Extract form from response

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

    const setDefaultForm = async (formId: string) => {
        const response = await fetch(`${baseApiUrl}/forms/${formId}/default`, {
            method: "POST",
        });
        if (!response.ok) {
            const data = await response.json().catch(() => ({}));
            throw new Error(data.message || data.error || "Failed to set default form");
        }
        setActiveDefaultId(formId);
    };

    const handleDeleteForm = async (formId: string) => {
        if (!confirm("确定要删除这个形态吗？")) return;

        try {
            const response = await fetch(
                `${baseApiUrl}/forms/${formId}`,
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
                await setDefaultForm(newDefaultId);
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
        setIsSaving(true);
        try {
            await setDefaultForm(formId);
        } catch (error) {
            console.error("Failed to set default form:", error);
        } finally {
            setIsSaving(false);
        }
    };

    const handleImageUpdate = (formId: string, newImages: FormReferenceImages) => {
        const updatedForms = forms.map(f => f.id === formId ? {
            ...f,
            threeViewImageUrl: newImages.three_view,
            faceSheetImageUrl: newImages.sheet,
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
