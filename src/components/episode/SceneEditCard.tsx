"use client";

import { Button, Card, CardHeader, CardContent, Textarea, Input, Badge } from "@/components/ui";
import { MapPin, Loader2, Save, Edit2, X, BookOpen } from "lucide-react";
import type { Scene } from "@/types/episode";

const parseStringArray = (raw?: string | null): string[] => {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
    } catch {
        // Fall back to loose parsing below.
    }
    return raw
        .split(/[\n,]/)
        .map((item) => item.trim())
        .filter(Boolean);
};

const serializeStringArray = (value: string): string | null => {
    const items = value
        .split(/[\n,]/)
        .map((item) => item.trim())
        .filter(Boolean);
    return items.length ? JSON.stringify(items) : null;
};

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
                                {isEditing ? "编辑场景" : scene.episodeLocation?.name || scene.episodeLocation?.setting || "未知地点"}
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
                        {/* Location - Note: setting is now managed through EpisodeLocation, not Scene */}
                        <div>
                            <label className="text-xs font-medium text-muted-foreground mb-1.5 block flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                地点
                            </label>
                            <div className="text-sm text-muted-foreground p-2 bg-muted rounded">
                                {scene.episodeLocation?.name || scene.episodeLocation?.setting || "未关联地点"}
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                                地点信息现在通过地点资源管理，请在地点库中编辑
                            </p>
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

                        {/* Evidence */}
                        <div>
                            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                                来源证据
                            </label>
                            <Textarea
                                value={parseStringArray(scene.evidenceRefs).join("\n")}
                                onChange={(e) => onChange("evidenceRefs", serializeStringArray(e.target.value))}
                                className="min-h-[70px] text-sm resize-none"
                                placeholder="每行一条证据，例如：E12：原文片段..."
                            />
                        </div>

                        <div>
                            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                                来源说明
                            </label>
                            <Textarea
                                value={scene.evidenceNote || ""}
                                onChange={(e) => onChange("evidenceNote", e.target.value || null)}
                                className="min-h-[60px] text-sm resize-none"
                                placeholder="说明为什么这段内容对应此场景..."
                            />
                        </div>

                        <div>
                            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                                场景理由
                            </label>
                            <Textarea
                                value={scene.sceneReason || ""}
                                onChange={(e) => onChange("sceneReason", e.target.value || null)}
                                className="min-h-[60px] text-sm resize-none"
                                placeholder="例如：承接转折，建立情绪基调..."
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
                        {(scene.episodeLocation?.name || scene.episodeLocation?.setting) && (
                            <div className="flex items-center gap-2 text-xs">
                                <MapPin className="h-3 w-3 text-muted-foreground" />
                                <span className="text-muted-foreground">{scene.episodeLocation?.name || scene.episodeLocation?.setting}</span>
                            </div>
                        )}
                        {scene.mood && (
                            <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-xs">
                                    {scene.mood}
                                </Badge>
                            </div>
                        )}
                        {(scene.evidenceRefs || scene.sceneReason) && (
                            <div className="flex items-center gap-2 text-xs">
                                <BookOpen className="h-3 w-3 text-muted-foreground" />
                                <span className="text-muted-foreground">已记录来源与理由</span>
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
