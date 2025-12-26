"use client";

import { Button, Badge, Textarea, Input } from "@/components/ui";
import { MapPin, Edit2, Save, Loader2 } from "lucide-react";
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
            <div className="flex items-center justify-between px-1">
                <span className="text-sm font-medium">场景大纲</span>
                <Badge variant="secondary" className="text-xs font-normal">
                    {scenes.length} 场景 · {totalPanels} 分镜
                </Badge>
            </div>

            {/* Scene List */}
            <div className="space-y-2">
                {scenes.map((scene, idx) => {
                    const isEditing = editingId === scene.id;
                    const isSaving = savingId === scene.id;
                    const hasUnsaved = hasChanges(scene.id);

                    return (
                        <div
                            key={scene.id}
                            className={cn(
                                "group relative rounded-lg border bg-card transition-all duration-200",
                                isEditing ? "ring-1 ring-primary border-primary p-3 shadow-md" : "hover:bg-muted/30 p-3 hover:border-primary/20",
                            )}
                        >
                            <div className="flex gap-3">
                                {/* Scene number */}
                                <div className="shrink-0 pt-0.5">
                                    <div className="h-6 w-6 rounded-md bg-muted flex items-center justify-center border text-[10px] font-bold text-muted-foreground font-mono">
                                        {idx + 1}
                                    </div>
                                </div>

                                {/* Content */}
                                <div className="flex-1 min-w-0">
                                    {isEditing ? (
                                        <div className="space-y-3">
                                            <Textarea
                                                value={scene.description}
                                                onChange={(e) => onChange(scene.id, "description", e.target.value)}
                                                placeholder="场景描述..."
                                                className="min-h-[80px] text-sm resize-none bg-background focus-visible:ring-1"
                                            />
                                            <div className="grid grid-cols-2 gap-2">
                                                <div className="space-y-1">
                                                    <label className="text-[10px] text-muted-foreground uppercase tracking-wider">Mood</label>
                                                    <Input
                                                        value={scene.mood || ""}
                                                        onChange={(e) => onChange(scene.id, "mood", e.target.value || null)}
                                                        placeholder="氛围 (如: 紧张)..."
                                                        className="h-7 text-xs bg-background"
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <label className="text-[10px] text-muted-foreground uppercase tracking-wider">Setting</label>
                                                    <Input
                                                        value={scene.setting || ""}
                                                        onChange={(e) => onChange(scene.id, "setting", e.target.value || null)}
                                                        placeholder="场景 (如: 街道)..."
                                                        className="h-7 text-xs bg-background"
                                                    />
                                                </div>
                                            </div>
                                            <div className="flex gap-2 justify-end pt-1">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-7 text-xs hover:bg-muted"
                                                    onClick={onCancel}
                                                >
                                                    取消
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    className="h-7 text-xs bg-primary text-primary-foreground shadow-sm"
                                                    onClick={() => onSave(scene.id)}
                                                    disabled={isSaving || !hasUnsaved}
                                                >
                                                    {isSaving ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Save className="h-3 w-3 mr-1" />}
                                                    保存修改
                                                </Button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="space-y-1.5">
                                            <p className="text-sm leading-relaxed text-foreground/90 font-medium">
                                                {scene.description}
                                            </p>
                                            <div className="flex items-center flex-wrap gap-2 pt-1">
                                                {/* Panel count */}
                                                {scene.panels && scene.panels.length > 0 && (
                                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-cyan-50 text-cyan-700 border border-cyan-100 dark:bg-cyan-900/20 dark:text-cyan-300 dark:border-cyan-800">
                                                        {scene.panels.filter(p => p.imageUrl).length}/{scene.panels.length} 分镜
                                                    </span>
                                                )}
                                                {scene.mood && (
                                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-purple-50 text-purple-700 border border-purple-100 dark:bg-purple-900/20 dark:text-purple-300 dark:border-purple-800">
                                                        {scene.mood}
                                                    </span>
                                                )}
                                                {scene.setting && (
                                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-100 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-800">
                                                        {scene.setting}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Action (Edit) - Only show when NOT editing */}
                                {!isEditing && (
                                    <div className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-background shadow-sm border"
                                            onClick={() => onEdit(scene.id)}
                                        >
                                            <Edit2 className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
