"use client";

import { useState } from "react";
import { Button, Card, CardHeader, CardContent, Textarea, Input, Badge } from "@/components/ui";
import { MapPin, Loader2, Save, Edit2, X, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Scene } from "@/types/project";

interface SceneEditCardProps {
    scene: Scene;
    index: number;
    isEditing: boolean;
    isSaving: boolean;
    hasUnsavedChanges: boolean;
    onEdit: () => void;
    onCancel: () => void;
    onSave: () => void;
    onChange: (field: string, value: string | null) => void;
}

export function SceneEditCard({
    scene,
    index,
    isEditing,
    isSaving,
    hasUnsavedChanges,
    onEdit,
    onCancel,
    onSave,
    onChange,
}: SceneEditCardProps) {
    return (
        <Card variant="interactive" className="overflow-hidden">
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                            <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                                {index + 1}
                            </span>
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="font-semibold text-sm">
                                {isEditing ? "编辑场景" : scene.setting || "未知地点"}
                            </div>
                            {!isEditing && (
                                <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                                    {scene.description}
                                </div>
                            )}
                        </div>
                    </div>

                    {!isEditing ? (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={onEdit}
                            className="h-8 w-8 p-0"
                        >
                            <Edit2 className="h-4 w-4" />
                        </Button>
                    ) : (
                        <div className="flex items-center gap-1">
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={onCancel}
                                disabled={isSaving}
                                className="h-8 w-8 p-0"
                            >
                                <X className="h-4 w-4" />
                            </Button>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={onSave}
                                disabled={isSaving || !hasUnsavedChanges}
                                className="h-8 w-8 p-0"
                            >
                                {isSaving ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Save className="h-4 w-4" />
                                )}
                            </Button>
                        </div>
                    )}
                </div>
            </CardHeader>

            <CardContent>
                {isEditing ? (
                    /* Editing mode: show all fields */
                    <div className="space-y-3">
                        {/* Setting */}
                        <div>
                            <label className="text-xs font-medium text-muted-foreground mb-1.5 block flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                地点
                            </label>
                            <Input
                                value={scene.setting || ""}
                                onChange={(e) => onChange("setting", e.target.value || null)}
                                className="text-sm"
                                placeholder="场景发生的地点..."
                            />
                        </div>

                        {/* Description */}
                        <div>
                            <label className="text-xs font-medium text-muted-foreground mb-1.5 block flex items-center gap-1">
                                <BookOpen className="h-3 w-3" />
                                场景描述
                            </label>
                            <Textarea
                                value={scene.description}
                                onChange={(e) => onChange("description", e.target.value)}
                                className="min-h-[100px] text-sm resize-none"
                                placeholder="描述这个场景的内容..."
                            />
                        </div>

                        {/* Mood */}
                        <div>
                            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                                氛围
                            </label>
                            <Input
                                value={scene.mood || ""}
                                onChange={(e) => onChange("mood", e.target.value || null)}
                                className="text-sm"
                                placeholder="如：温馨、紧张、悲伤..."
                            />
                        </div>

                        {hasUnsavedChanges && (
                            <div className="pt-2 border-t">
                                <p className="text-xs text-muted-foreground">
                                    有未保存的更改
                                </p>
                            </div>
                        )}
                    </div>
                ) : (
                    /* View mode: show summary */
                    <div className="space-y-2">
                        {scene.setting && (
                            <div className="flex items-center gap-2 text-xs">
                                <MapPin className="h-3 w-3 text-muted-foreground" />
                                <span className="text-muted-foreground">{scene.setting}</span>
                            </div>
                        )}
                        {scene.mood && (
                            <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-xs">
                                    {scene.mood}
                                </Badge>
                            </div>
                        )}
                        {scene.panels && scene.panels.length > 0 && (
                            <div className="flex items-center gap-2">
                                <Badge variant="secondary" className="text-xs">
                                    {scene.panels.length} 个分镜
                                </Badge>
                            </div>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

