"use client";

import { Button, Card, CardContent, Badge, Textarea, Input } from "@/components/ui";
import { MapPin, Edit2, Save, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface Scene {
    id: string;
    order: number;
    description: string;
    mood?: string | null;
    setting?: string | null;
    panels?: Array<{ id: string; imageUrl?: string | null }>;
}

interface SceneListProps {
    scenes: Scene[];
    editingId: string | null;
    savingId: string | null;
    onEdit: (sceneId: string) => void;
    onCancel: () => void;
    onSave: (sceneId: string) => void;
    onChange: (sceneId: string, field: string, value: string | null) => void;
    hasChanges: (sceneId: string) => boolean;
}

export function SceneList({
    scenes,
    editingId,
    savingId,
    onEdit,
    onCancel,
    onSave,
    onChange,
    hasChanges,
}: SceneListProps) {
    if (scenes.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                    <MapPin className="h-8 w-8 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">
                    解析故事后自动生成场景
                </p>
            </div>
        );
    }

    const totalPanels = scenes.reduce((acc, s) => acc + (s.panels?.length || 0), 0);

    return (
        <div className="space-y-4">
            {/* Stats header */}
            <div className="flex items-center gap-4 px-1">
                <div className="flex items-center gap-2">
                    <Badge variant="outline">{scenes.length} 场景</Badge>
                    <Badge variant="outline">{totalPanels} 分镜</Badge>
                </div>
            </div>

            {/* Scene cards */}
            <div className="space-y-3">
                {scenes.map((scene, idx) => {
                    const isEditing = editingId === scene.id;
                    const isSaving = savingId === scene.id;
                    const hasUnsaved = hasChanges(scene.id);
                    const panelCount = scene.panels?.length || 0;

                    return (
                        <Card
                            key={scene.id}
                            className={cn(
                                "transition-all duration-200",
                                isEditing && "ring-2 ring-primary/50"
                            )}
                        >
                            <CardContent className="p-4">
                                <div className="flex items-start gap-3">
                                    {/* Scene number */}
                                    <div className="h-8 w-8 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                                        <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                                            {idx + 1}
                                        </span>
                                    </div>

                                    {/* Content */}
                                    <div className="flex-1 min-w-0 space-y-3">
                                        {isEditing ? (
                                            <>
                                                <Textarea
                                                    value={scene.description}
                                                    onChange={(e) => onChange(scene.id, "description", e.target.value)}
                                                    placeholder="场景描述..."
                                                    className="min-h-[80px] text-sm resize-none"
                                                />
                                                <div className="grid grid-cols-2 gap-2">
                                                    <div>
                                                        <label className="text-xs text-muted-foreground mb-1 block">氛围</label>
                                                        <Input
                                                            value={scene.mood || ""}
                                                            onChange={(e) => onChange(scene.id, "mood", e.target.value || null)}
                                                            placeholder="如: 紧张、欢快..."
                                                            className="h-8 text-xs"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="text-xs text-muted-foreground mb-1 block">场景</label>
                                                        <Input
                                                            value={scene.setting || ""}
                                                            onChange={(e) => onChange(scene.id, "setting", e.target.value || null)}
                                                            placeholder="如: 室内、森林..."
                                                            className="h-8 text-xs"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="flex gap-2 pt-1">
                                                    <Button
                                                        size="sm"
                                                        className="h-7 text-xs"
                                                        onClick={() => onSave(scene.id)}
                                                        disabled={isSaving || !hasUnsaved}
                                                    >
                                                        {isSaving ? (
                                                            <Loader2 className="h-3 w-3 animate-spin" />
                                                        ) : (
                                                            <>
                                                                <Save className="h-3 w-3 mr-1" />
                                                                保存
                                                            </>
                                                        )}
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-7 text-xs"
                                                        onClick={onCancel}
                                                    >
                                                        <X className="h-3 w-3 mr-1" />
                                                        取消
                                                    </Button>
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <p className="text-sm leading-relaxed">{scene.description}</p>
                                                <div className="flex items-center gap-3 text-xs">
                                                    {scene.mood && (
                                                        <Badge variant="secondary" className="text-xs">
                                                            {scene.mood}
                                                        </Badge>
                                                    )}
                                                    {scene.setting && (
                                                        <span className="text-muted-foreground">
                                                            📍 {scene.setting}
                                                        </span>
                                                    )}
                                                    <span className="text-muted-foreground">
                                                        {panelCount} 分镜
                                                    </span>
                                                </div>
                                            </>
                                        )}
                                    </div>

                                    {/* Edit button */}
                                    {!isEditing && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="h-7 w-7 p-0 shrink-0"
                                            onClick={() => onEdit(scene.id)}
                                        >
                                            <Edit2 className="h-3.5 w-3.5" />
                                        </Button>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>
        </div>
    );
}
