"use client";

import { useState, useEffect } from "react";
import { Plus, Edit, Trash2, Image as ImageIcon, Check, X, Star, Loader2, Sparkles, Wand2 } from "lucide-react";
import { Button, Input, Textarea, Label, useToast, ScrollArea } from "@/components/ui";
import type { Character, CharacterForm } from "@/types/episode";
import { cn } from "@/lib/infra/utils";
import { CharacterReferenceManager } from "./components/CharacterReferenceManager";

interface CharacterFormManagerProps {
    character: Character;
    episodeId: string;
    onFormsChange?: (forms: CharacterForm[]) => void;
}

type FormReferenceImages = {
    three_view: string | null;
    sheet: string | null;
    item_design: string | null;
    action_pose: string | null;
    outfit_design: string | null;
};

export function CharacterFormManager({
    character,
    episodeId,
    onFormsChange
}: CharacterFormManagerProps) {
    const [forms, setForms] = useState<CharacterForm[]>(character.forms || []);
    // Phase 2: Track default form ID locally for optimistic UI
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
            setIsCreating(false);
        } catch (error) {
            console.error("Failed to create form:", error);
            alert(error instanceof Error ? error.message : "Failed to create form");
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
            setIsSaving(false);
        } catch (error) {
            console.error("Failed to update form:", error);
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

                // If handleUpdateForm is async and we need immediate state:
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
                            canDelete={forms.length > 1} // Only allow delete if more than 1 form
                            onEdit={() => setEditingFormId(form.id)}
                            onCancel={() => setEditingFormId(null)}
                            onSave={(updates) => handleUpdateForm(form.id, updates)}
                            onDelete={() => handleDeleteForm(form.id)}
                            onSetDefault={() => handleSetDefault(form.id)}
                            onImageUpdate={(images) => handleImageUpdate(form.id, images)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

interface FormCardProps {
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

function FormCard({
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
                    formId: form.id, // Target specific form
                    // Note: We don't send characterName here, letting backend use the Character's main name.
                    // form.name is usually "Form 1", "Battle Mode", etc., not the character's actual name.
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
                // In a real implementation, we might reload or poll for updates
            }
        } catch (error) {
            console.error("Generation error:", error);
            toast.error(error instanceof Error ? error.message : "未知错误");
        } finally {
            setIsGenerating(false);
        }
    };

    useEffect(() => {
        setFormData({
            name: form.name,
            description: form.description || "",
            appearance: form.appearance,
            clothing: form.clothing,
            colors: form.colors,
        });
    }, [form]);

    const handleSave = () => {
        onSave(formData);
    };

    return (
        <div className={cn(
            "border rounded-lg p-4 space-y-3",
            isDefault && "border-primary/50 bg-primary/5"
        )}>
            <div className="flex items-start justify-between">
                <div className="flex-1">
                    {isEditing ? (
                        <div className="space-y-2">
                            <Input
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="形态名称"
                                className="font-medium"
                            />
                            <Textarea
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                placeholder="形态描述（可选）"
                                className="text-xs min-h-[60px]"
                            />
                        </div>
                    ) : (
                        <div>
                            <div className="flex items-center gap-2">
                                <h4 className="font-medium text-sm">{form.name}</h4>
                                {isDefault && (
                                    <span className="text-xs px-2 py-0.5 bg-primary/10 text-primary rounded">
                                        默认
                                    </span>
                                )}
                            </div>
                            {form.description && (
                                <p className="text-xs text-muted-foreground mt-1">{form.description}</p>
                            )}
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-1 ml-2">
                    {isEditing ? (
                        <>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={handleSave}
                                disabled={isSaving}
                            >
                                <Check className="h-4 w-4" />
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={onCancel}
                                disabled={isSaving}
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        </>
                    ) : (
                        <>
                            {!isDefault && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={onSetDefault}
                                    title="设为默认"
                                    className="text-muted-foreground hover:text-yellow-500"
                                >
                                    <Star className="h-4 w-4" />
                                </Button>
                            )}
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={onEdit}
                            >
                                <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={onDelete}
                                disabled={!canDelete}
                                title={canDelete ? "删除形态" : "至少保留一个形态"}
                            >
                                <Trash2 className={cn("h-4 w-4", !canDelete && "opacity-50")} />
                            </Button>
                        </>
                    )}
                </div>
            </div>

            {isEditing ? (
                <div className="space-y-3 pt-2 border-t">
                    <div className="space-y-2">
                        <Label className="text-xs">外貌描写</Label>
                        <Textarea
                            value={formData.appearance}
                            onChange={(e) => setFormData({ ...formData, appearance: e.target.value })}
                            placeholder="此形态的外貌特征"
                            className="text-xs min-h-[80px]"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label className="text-xs">服装</Label>
                        <Textarea
                            value={formData.clothing}
                            onChange={(e) => setFormData({ ...formData, clothing: e.target.value })}
                            placeholder="此形态的服装"
                            className="text-xs min-h-[60px]"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label className="text-xs">代表色</Label>
                        <Input
                            value={formData.colors}
                            onChange={(e) => setFormData({ ...formData, colors: e.target.value })}
                            placeholder="此形态的颜色"
                            className="text-xs"
                        />
                    </div>

                    <div className="pt-2 border-t space-y-3">
                        <div className="flex items-center justify-between">
                            <Label className="text-xs flex items-center gap-1.5">
                                <Sparkles className="h-3.5 w-3.5 text-orange-500" />
                                AI 辅助生成
                            </Label>
                        </div>

                        {generatedPrompt && (
                            <div className="space-y-1.5 animate-in fade-in duration-300">
                                <div className="flex items-center justify-between">
                                    <Label className="text-[10px] text-muted-foreground">生成的提示词 (Preview)</Label>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-5 text-[10px]"
                                        onClick={() => setGeneratedPrompt(null)}
                                    >
                                        清除
                                    </Button>
                                </div>
                                <div className="relative">
                                    <ScrollArea className="h-24 w-full rounded-md border border-input bg-muted/30 p-2">
                                        <p className="text-[11px] text-muted-foreground leading-relaxed font-mono">
                                            {generatedPrompt}
                                        </p>
                                    </ScrollArea>
                                </div>
                            </div>
                        )}

                        <div className="flex gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isGenerating}
                                onClick={() => handleGenerate(true)}
                                className="flex-1 h-8 text-xs"
                            >
                                {isGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Wand2 className="h-3.5 w-3.5 mr-1.5" />}
                                预览提示词 (Dry Run)
                            </Button>
                            <Button
                                type="button"
                                variant="default" // Changed from outline to default for emphasis
                                size="sm"
                                disabled={isGenerating}
                                onClick={() => handleGenerate(false)}
                                className="flex-1 h-8 text-xs bg-orange-600 hover:bg-orange-700"
                            >
                                {isGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <ImageIcon className="h-3.5 w-3.5 mr-1.5" />}
                                生成参考图
                            </Button>
                        </div>
                    </div>

                    <div className="pt-2 border-t">
                        <Label className="text-xs mb-2 block">参考图 (分类管理)</Label>
                        <CharacterReferenceManager
                            episodeId={episodeId}
                            characterId={characterId}
                            formId={form.id}
                            images={{
                                three_view: form.threeViewImageUrl,
                                sheet: form.faceSheetImageUrl,
                                item_design: form.itemDesignImageUrl,
                                action_pose: form.actionPoseImageUrl,
                                outfit_design: form.outfitDesignImageUrl
                            }}
                            onImagesChange={(newImages) => onImageUpdate(newImages)}
                        />
                    </div>
                </div>
            ) : (
                <div className="text-xs text-muted-foreground space-y-1 pt-2 border-t">
                    <div><span className="font-medium">外貌：</span>{form.appearance}</div>
                    <div><span className="font-medium">服装：</span>{form.clothing}</div>
                    <div><span className="font-medium">颜色：</span>{form.colors}</div>
                    {(() => {
                        const count = [
                            form.faceSheetImageUrl,
                            form.threeViewImageUrl,
                            form.itemDesignImageUrl,
                            form.actionPoseImageUrl,
                            form.outfitDesignImageUrl
                        ].filter(Boolean).length;

                        return count > 0 && (
                            <div className="flex items-center gap-1 mt-2">
                                <ImageIcon className="h-3 w-3" />
                                <span>{count} 张参考图</span>
                            </div>
                        );
                    })()}
                </div>
            )}
        </div>
    );
}
