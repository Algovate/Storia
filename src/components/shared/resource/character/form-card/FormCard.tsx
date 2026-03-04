import { useEffect, useState } from "react";
import { useToast } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import type { BaseCharacterForm, FormReferenceImages } from "@/types/episode";
import { FormCardContent } from "./FormCardContent";
import { FormCardHeader } from "./FormCardHeader";

export interface FormCardProps {
    form: BaseCharacterForm;
    isDefault: boolean;
    characterId?: string;
    episodeId?: string;
    generateApiUrl: string;
    formsApiBaseUrl: string;
    isEditing: boolean;
    isSaving: boolean;
    canDelete: boolean;
    readOnly?: boolean;
    onEdit: () => void;
    onCancel: () => void;
    onSave: (updates: Partial<BaseCharacterForm>) => void;
    onDelete: () => void;
    onSetDefault: () => void;
    onImageUpdate: (images: FormReferenceImages) => void;
}

export function FormCard({
    form,
    isDefault,
    characterId,
    episodeId,
    generateApiUrl,
    formsApiBaseUrl,
    isEditing,
    isSaving,
    canDelete,
    readOnly,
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
        personality: form.personality || "",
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
            personality: form.personality || "",
        });
    }, [form]);

    const handleGenerate = async (isDryRun: boolean) => {
        setIsGenerating(true);
        setGeneratedPrompt(null);
        try {
            const response = await fetch(generateApiUrl, {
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
                throw new Error(data.message || data.error || "生成失败");
            }

            const result = await response.json();

            if (isDryRun && result.data?.prompt) {
                setGeneratedPrompt(result.data.prompt);
                toast.success("提示词生成成功");
            } else if (!isDryRun) {
                const taskId: string | undefined = result.data?.taskId || result.taskId;
                // Check if synchronous result returned images (Standard for Series, optional for Episode)
                if (result.data?.images || result.data?.imageUrl) {
                    toast.success("生成完成");
                    onImageUpdate?.(result.data?.images || {});
                } else if (taskId) {
                    toast.success(`生成任务已提交（任务ID：${taskId.slice(0, 8)}...）`);
                } else {
                    toast.success("生成任务已提交，请稍后查看结果");
                }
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
        <div
            className={cn(
                "border rounded-lg p-4 space-y-3",
                isDefault && "border-primary/50 bg-primary/5"
            )}
        >
            <FormCardHeader
                form={form}
                isDefault={isDefault}
                isEditing={isEditing}
                isSaving={isSaving}
                canDelete={canDelete}
                readOnly={readOnly}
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
                baseApiUrl={`${formsApiBaseUrl}/${form.id}`}
                onImageUpdate={onImageUpdate}
                readOnly={readOnly}
            />
        </div>
    );
}
