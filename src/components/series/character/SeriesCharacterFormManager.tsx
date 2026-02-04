"use client";

import React, { useState } from "react";
import { Button, Card, CardContent, Badge, Input, Textarea, Label } from "@/components/ui";
import { Plus, Trash2, Star, Eye } from "lucide-react";
import type { SeriesCharacterForm } from "@/types/episode";

interface SeriesCharacterFormManagerProps {
    characterId: string;
    seriesId: string;
    forms: SeriesCharacterForm[];
    onFormsChange: () => void;
}

export function SeriesCharacterFormManager({
    characterId,
    seriesId,
    forms,
    onFormsChange,
}: SeriesCharacterFormManagerProps) {
    const [isCreating, setIsCreating] = useState(false);
    const [editingFormId, setEditingFormId] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        name: "",
        description: "",
        appearance: "",
        clothing: "",
        colors: "",
        order: 0,
        isDefault: false,
    });

    const handleCreate = async () => {
        try {
            const response = await fetch(
                `/api/series/${seriesId}/characters/${characterId}/forms`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(formData),
                }
            );

            if (!response.ok) throw new Error("Failed to create form");

            setIsCreating(false);
            setFormData({
                name: "",
                description: "",
                appearance: "",
                clothing: "",
                colors: "",
                order: 0,
                isDefault: false,
            });
            onFormsChange();
        } catch (error) {
            console.error("Error creating form:", error);
        }
    };

    const handleDelete = async (formId: string) => {
        if (!confirm("确定删除此形态吗？")) return;

        try {
            const response = await fetch(
                `/api/series/${seriesId}/characters/${characterId}/forms/${formId}`,
                { method: "DELETE" }
            );

            if (!response.ok) throw new Error("Failed to delete form");
            onFormsChange();
        } catch (error) {
            console.error("Error deleting form:", error);
        }
    };

    const handleSetDefault = async (formId: string) => {
        try {
            const response = await fetch(
                `/api/series/${seriesId}/characters/${characterId}/forms/${formId}`,
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ isDefault: true }),
                }
            );

            if (!response.ok) throw new Error("Failed to set default");
            onFormsChange();
        } catch (error) {
            console.error("Error setting default:", error);
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">角色形态管理</h3>
                <Button
                    size="sm"
                    onClick={() => setIsCreating(true)}
                    className="h-8"
                >
                    <Plus className="h-3.5 w-3.5 mr-1.5" />
                    添加形态
                </Button>
            </div>

            {/* Existing Forms */}
            <div className="grid grid-cols-1 gap-3">
                {forms.map((form) => (
                    <Card key={form.id} className="bg-card/50">
                        <CardContent className="p-3">
                            <div className="flex items-start justify-between">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                        <span className="font-medium">{form.name}</span>
                                        {form.isDefault && (
                                            <Badge variant="secondary" className="h-5 text-xs">
                                                <Star className="h-3 w-3 mr-1" />
                                                默认
                                            </Badge>
                                        )}
                                    </div>
                                    {form.description && (
                                        <p className="text-xs text-muted-foreground mt-1">
                                            {form.description}
                                        </p>
                                    )}
                                    <div className="mt-2 flex gap-2 text-xs">
                                        <Badge variant="outline">外貌: {form.appearance.slice(0, 20)}...</Badge>
                                        <Badge variant="outline">服装: {form.clothing.slice(0, 20)}...</Badge>
                                    </div>
                                </div>
                                <div className="flex gap-1">
                                    {!form.isDefault && (
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => handleSetDefault(form.id)}
                                            className="h-7 w-7 p-0"
                                        >
                                            <Star className="h-3.5 w-3.5" />
                                        </Button>
                                    )}
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => handleDelete(form.id)}
                                        className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Create Form Dialog */}
            {isCreating && (
                <Card className="border-2 border-primary">
                    <CardContent className="p-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <h4 className="font-semibold">创建新形态</h4>
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setIsCreating(false)}
                            >
                                取消
                            </Button>
                        </div>

                        <div className="space-y-3">
                            <div>
                                <Label className="text-xs">形态名称*</Label>
                                <Input
                                    value={formData.name}
                                    onChange={(e) =>
                                        setFormData({ ...formData, name: e.target.value })
                                    }
                                    placeholder="如：默认形态、战斗形态"
                                    className="h-8"
                                />
                            </div>

                            <div>
                                <Label className="text-xs">描述</Label>
                                <Input
                                    value={formData.description}
                                    onChange={(e) =>
                                        setFormData({ ...formData, description: e.target.value })
                                    }
                                    placeholder="简短描述此形态"
                                    className="h-8"
                                />
                            </div>

                            <div>
                                <Label className="text-xs">外貌特征*</Label>
                                <Textarea
                                    value={formData.appearance}
                                    onChange={(e) =>
                                        setFormData({ ...formData, appearance: e.target.value })
                                    }
                                    placeholder="描述外貌..."
                                    className="min-h-[60px] text-sm"
                                />
                            </div>

                            <div>
                                <Label className="text-xs">服装*</Label>
                                <Textarea
                                    value={formData.clothing}
                                    onChange={(e) =>
                                        setFormData({ ...formData, clothing: e.target.value })
                                    }
                                    placeholder="描述服装..."
                                    className="min-h-[60px] text-sm"
                                />
                            </div>

                            <div>
                                <Label className="text-xs">色彩/标记*</Label>
                                <Input
                                    value={formData.colors}
                                    onChange={(e) =>
                                        setFormData({ ...formData, colors: e.target.value })
                                    }
                                    placeholder="主要色彩和标志性特征"
                                    className="h-8"
                                />
                            </div>

                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={formData.isDefault}
                                    onChange={(e) =>
                                        setFormData({ ...formData, isDefault: e.target.checked })
                                    }
                                    className="h-4 w-4"
                                />
                                <Label className="text-xs">设为默认形态</Label>
                            </div>

                            <Button
                                onClick={handleCreate}
                                disabled={
                                    !formData.name ||
                                    !formData.appearance ||
                                    !formData.clothing ||
                                    !formData.colors
                                }
                                className="w-full h-8"
                            >
                                创建形态
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
