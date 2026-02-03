import { useState, useEffect } from "react";
import { useToast } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import type { CharacterForm } from "@/types/episode";
import type { FormReferenceImages } from "../hooks/useCharacterForms";
import { FormCardHeader } from "./FormCardHeader";
import { FormCardContent } from "./FormCardContent";

export interface FormCardProps {
    form: CharacterForm;
    isDefault: boolean;
    characterId: string;
    episodeId: string;
    isEditing: boolean;
    isSaving: boolean;
    canDelete: boolean;
    onEdit: () => void;
    onCancel: () => void;
    onSave: (updates: Partial<CharacterForm>) => void;
    onDelete: () => void;
    onSetDefault: () => void;
    onImageUpdate: (images: FormReferenceImages) => void;
}

export function FormCard({
    form,
    isDefault,
    characterId,
    episodeId,
    isEditing,
    isSaving,
    canDelete,
    onEdit,
    onCancel,
    onSave,
    onDelete,
    onSetDefault,
    onImageUpdate,
}: FormCardProps) {
    const [formData, setFormData] = useState({
        name: form.name,
        description: form.description || "",
        appearance: form.appearance,
        clothing: form.clothing,
        colors: form.colors,
    });

    const toast = useToast();
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedPrompt, setGeneratedPrompt] = useState<string | null>(null);

    useEffect(() => {
        setFormData({
            name: form.name,
            description: form.description || "",
            appearance: form.appearance,
            clothing: form.clothing,
            colors: form.colors,
        });
    }, [form]);

    const handleGenerate = async (isDryRun: boolean) => {
        setIsGenerating(true);
        setGeneratedPrompt(null);
        try {
            const response = await fetch(`/api/episodes/${episodeId}/characters/${characterId}/reference`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    dryRun: isDryRun,
                    appearance: formData.appearance,
                    clothing: formData.clothing,
                    colors: formData.colors,
                    formId: form.id,
                }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.message || data.error || "Generation failed");
            }

            const result = await response.json();

            if (isDryRun && result.data?.prompt) {
                setGeneratedPrompt(result.data.prompt);
                toast.success("Dry Run 提示词已生成");
            } else if (!isDryRun) {
                toast.success("生成任务已提交，请稍后查看结果");
            }
        } catch (error) {
            console.error("Generation error:", error);
            toast.error(error instanceof Error ? error.message : "未知错误");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleSave = () => {
        onSave(formData);
    };

    return (
        <div className={cn(
            "border rounded-lg p-4 space-y-3",
            isDefault && "border-primary/50 bg-primary/5"
        )}>
            <FormCardHeader
                form={form}
                isDefault={isDefault}
                isEditing={isEditing}
                isSaving={isSaving}
                canDelete={canDelete}
                formData={formData}
                onFormDataChange={(updates) => setFormData(prev => ({ ...prev, ...updates }))}
                onEdit={onEdit}
                onCancel={onCancel}
                onSave={handleSave}
                onDelete={onDelete}
                onSetDefault={onSetDefault}
            />

            <FormCardContent
                form={form}
                formData={formData}
                onFormDataChange={(updates) => setFormData(prev => ({ ...prev, ...updates }))}
                isEditing={isEditing}
                isGenerating={isGenerating}
                generatedPrompt={generatedPrompt}
                onClearPrompt={() => setGeneratedPrompt(null)}
                onGenerate={handleGenerate}
                episodeId={episodeId}
                characterId={characterId}
                onImageUpdate={onImageUpdate}
            />
        </div>
    );
}
