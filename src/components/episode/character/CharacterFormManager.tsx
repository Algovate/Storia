"use client";

import { useState, useEffect } from "react";
import { Plus, Edit, Trash2, Image as ImageIcon, Check, X } from "lucide-react";
import { Button } from "@/components/ui";
import { Input, Textarea, Label } from "@/components/ui";
import type { Character, CharacterForm, CharacterFormReferenceImage } from "@/types/episode";
import { cn } from "@/lib/infra/utils";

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
    const [forms, setForms] = useState<CharacterForm[]>(character.forms || []);
    const [editingFormId, setEditingFormId] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (character.forms) {
            setForms(character.forms);
        }
    }, [character.forms]);

    const handleCreateForm = async () => {
        setIsCreating(true);
        try {
            const response = await fetch(
                `/api/episodes/${episodeId}/characters/${character.id}/forms`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        name: "新形态",
                        description: "",
                        appearance: character.appearance,
                        clothing: character.clothing,
                        colors: character.colors,
                        isDefault: forms.length === 0,
                        order: forms.length,
                    }),
                }
            );

            if (!response.ok) throw new Error("Failed to create form");

            const newForm = await response.json();
            const updatedForms = [...forms, newForm];
            setForms(updatedForms);
            onFormsChange?.(updatedForms);
            setIsCreating(false);
        } catch (error) {
            console.error("Failed to create form:", error);
            setIsCreating(false);
        }
    };

    const handleUpdateForm = async (formId: string, updates: Partial<CharacterForm>) => {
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
            const updatedForms = forms.map(f => f.id === formId ? updatedForm : f);
            setForms(updatedForms);
            onFormsChange?.(updatedForms);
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

            if (!response.ok) throw new Error("Failed to delete form");

            const updatedForms = forms.filter(f => f.id !== formId);
            setForms(updatedForms);
            onFormsChange?.(updatedForms);
        } catch (error) {
            console.error("Failed to delete form:", error);
        }
    };

    const handleSetDefault = async (formId: string) => {
        await handleUpdateForm(formId, { isDefault: true });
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
                            characterId={character.id}
                            episodeId={episodeId}
                            isEditing={editingFormId === form.id}
                            isSaving={isSaving}
                            onEdit={() => setEditingFormId(form.id)}
                            onCancel={() => setEditingFormId(null)}
                            onSave={(updates) => handleUpdateForm(form.id, updates)}
                            onDelete={() => handleDeleteForm(form.id)}
                            onSetDefault={() => handleSetDefault(form.id)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

interface FormCardProps {
    form: CharacterForm;
    characterId: string;
    episodeId: string;
    isEditing: boolean;
    isSaving: boolean;
    onEdit: () => void;
    onCancel: () => void;
    onSave: (updates: Partial<CharacterForm>) => void;
    onDelete: () => void;
    onSetDefault: () => void;
}

function FormCard({
    form,
    characterId,
    episodeId,
    isEditing,
    isSaving,
    onEdit,
    onCancel,
    onSave,
    onDelete,
    onSetDefault,
}: FormCardProps) {
    const [formData, setFormData] = useState({
        name: form.name,
        description: form.description || "",
        appearance: form.appearance,
        clothing: form.clothing,
        colors: form.colors,
    });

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
            form.isDefault && "border-primary/50 bg-primary/5"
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
                                {form.isDefault && (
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
                            {!form.isDefault && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={onSetDefault}
                                    title="设为默认"
                                >
                                    <Check className="h-4 w-4" />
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
                            >
                                <Trash2 className="h-4 w-4" />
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
                </div>
            ) : (
                <div className="text-xs text-muted-foreground space-y-1 pt-2 border-t">
                    <div><span className="font-medium">外貌：</span>{form.appearance}</div>
                    <div><span className="font-medium">服装：</span>{form.clothing}</div>
                    <div><span className="font-medium">颜色：</span>{form.colors}</div>
                    {form.referenceImages && form.referenceImages.length > 0 && (
                        <div className="flex items-center gap-1 mt-2">
                            <ImageIcon className="h-3 w-3" />
                            <span>{form.referenceImages.length} 张参考图</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
