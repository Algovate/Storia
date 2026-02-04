import { Check, X, Star, Edit, Trash2, Eye, EyeOff } from "lucide-react";
import { Button, Input, Textarea } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import type { BaseCharacterForm } from "@/types/episode";

interface FormCardHeaderProps {
    form: BaseCharacterForm;
    isDefault: boolean;
    isEditing: boolean;
    isSaving: boolean;
    canDelete: boolean;
    readOnly?: boolean;
    formData: {
        name: string;
        description: string;
    };
    onFormDataChange: (updates: Partial<{ name: string; description: string }>) => void;
    onEdit: () => void;
    onCancel: () => void;
    onSave: () => void;
    onDelete: () => void;
    onSetDefault: () => void;
}

export function FormCardHeader({
    form,
    isDefault,
    isEditing,
    isSaving,
    canDelete,
    readOnly,
    formData,
    onFormDataChange,
    onEdit,
    onCancel,
    onSave,
    onDelete,
    onSetDefault
}: FormCardHeaderProps) {
    return (
        <div className="flex items-start justify-between">
            <div className="flex-1">
                {isEditing && !readOnly ? (
                    <div className="space-y-2">
                        <Input
                            value={formData.name}
                            onChange={(e) => onFormDataChange({ name: e.target.value })}
                            placeholder="形态名称"
                            className="font-medium"
                        />
                        <Textarea
                            value={formData.description}
                            onChange={(e) => onFormDataChange({ description: e.target.value })}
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
                    readOnly ? (
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={onCancel}
                            title="收起详情"
                        >
                            <EyeOff className="h-4 w-4" />
                        </Button>
                    ) : (
                        <>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={onSave}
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
                    )
                ) : (
                    <>
                        {!isDefault && !readOnly && (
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
                            title={readOnly ? "查看详情" : "编辑"}
                        >
                            {readOnly ? <Eye className="h-4 w-4" /> : <Edit className="h-4 w-4" />}
                        </Button>
                        {!readOnly && (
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
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
