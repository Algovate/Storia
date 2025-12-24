"use client";

import { useState } from "react";
import { Button, Card, CardHeader, CardContent, Textarea, Input, Badge } from "@/components/ui";
import { LayoutGrid, Loader2, Camera, MessageCircle, Heart, Save, Edit2, X } from "lucide-react";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Panel } from "@/types/project";

interface PanelEditCardProps {
    panel: Panel;
    index: number;
    isEditing: boolean;
    isSaving: boolean;
    hasUnsavedChanges: boolean;
    onEdit: () => void;
    onCancel: () => void;
    onSave: () => void;
    onChange: (field: string, value: string) => void;
}

export function PanelEditCard({
    panel,
    index,
    isEditing,
    isSaving,
    hasUnsavedChanges,
    onEdit,
    onCancel,
    onSave,
    onChange,
}: PanelEditCardProps) {
    return (
        <Card
            className={cn(
                "transition-all hover:shadow-lg",
                isEditing && "ring-2 ring-primary shadow-xl",
                hasUnsavedChanges && !isEditing && "ring-1 ring-yellow-500/50"
            )}
        >
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                            <span className="text-sm font-bold text-primary">{index + 1}</span>
                        </div>
                        <span className="text-sm font-medium">分镜 {index + 1}</span>
                        {hasUnsavedChanges && !isEditing && (
                            <Badge variant="outline" className="text-xs bg-yellow-50 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 border-yellow-500/30">
                                未保存
                            </Badge>
                        )}
                    </div>
                    {isEditing ? (
                        <div className="flex gap-1">
                            <Button size="sm" onClick={onSave} disabled={isSaving}>
                                {isSaving ? (
                                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                                ) : (
                                    <Save className="h-3 w-3 mr-1" />
                                )}
                                保存
                            </Button>
                            <Button size="sm" variant="ghost" onClick={onCancel}>
                                <X className="h-3 w-3" />
                            </Button>
                        </div>
                    ) : (
                        <Button size="sm" variant="ghost" onClick={onEdit}>
                            <Edit2 className="h-3 w-3 mr-1" />
                            编辑
                        </Button>
                    )}
                </div>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Panel image placeholder */}
                <div className="aspect-[4/3] rounded-lg bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center border-2 border-dashed border-border overflow-hidden relative group">
                    {panel.imageUrl ? (
                        <>
                            <img
                                src={panel.imageUrl}
                                alt={`Panel ${index + 1}`}
                                className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                        </>
                    ) : (
                        <div className="text-center">
                            <LayoutGrid className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                            <span className="text-xs text-muted-foreground">待生成</span>
                        </div>
                    )}
                </div>

                {/* Action */}
                <div>
                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5 mb-2">
                        <Camera className="h-3.5 w-3.5 text-primary" />
                        动作描述
                    </label>
                    {isEditing ? (
                        <Textarea
                            value={panel.action}
                            onChange={(e) => onChange("action", e.target.value)}
                            className="min-h-[80px] text-sm resize-none"
                            placeholder="描述这个分镜的动作..."
                        />
                    ) : (
                        <div className="min-h-[60px] p-3 rounded-lg bg-muted/50 text-sm leading-relaxed">
                            {panel.action || <span className="text-muted-foreground italic">（未设置）</span>}
                        </div>
                    )}
                </div>

                {/* Camera & Emotion */}
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="text-xs font-semibold text-foreground mb-2 block">镜头类型</label>
                        {isEditing ? (
                            <select
                                value={panel.cameraType || ""}
                                onChange={(e) => onChange("cameraType", e.target.value)}
                                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm focus:ring-2 focus:ring-primary/20"
                            >
                                <option value="">选择镜头</option>
                                {CAMERA_TYPES.map((ct) => (
                                    <option key={ct.value} value={ct.value}>
                                        {ct.label}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <div className="p-2 rounded-lg bg-muted/50 text-sm min-h-[36px] flex items-center">
                                {CAMERA_TYPES.find((c) => c.value === panel.cameraType)?.label || (
                                    <span className="text-muted-foreground italic">未设置</span>
                                )}
                            </div>
                        )}
                    </div>
                    <div>
                        <label className="text-xs font-semibold text-foreground flex items-center gap-1.5 mb-2">
                            <Heart className="h-3.5 w-3.5 text-primary" />
                            情绪
                        </label>
                        {isEditing ? (
                            <select
                                value={panel.emotion || ""}
                                onChange={(e) => onChange("emotion", e.target.value)}
                                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm focus:ring-2 focus:ring-primary/20"
                            >
                                <option value="">选择情绪</option>
                                {EMOTIONS.map((em) => (
                                    <option key={em.value} value={em.value}>
                                        {em.emoji} {em.label}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <div className="p-2 rounded-lg bg-muted/50 text-sm min-h-[36px] flex items-center">
                                {panel.emotion ? (
                                    <>
                                        <span className="mr-1.5">{EMOTIONS.find((e) => e.value === panel.emotion)?.emoji}</span>
                                        <span>{EMOTIONS.find((e) => e.value === panel.emotion)?.label}</span>
                                    </>
                                ) : (
                                    <span className="text-muted-foreground italic">未设置</span>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Dialogue */}
                <div>
                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5 mb-2">
                        <MessageCircle className="h-3.5 w-3.5 text-primary" />
                        台词
                    </label>
                    {isEditing ? (
                        <Input
                            value={panel.dialogue || ""}
                            onChange={(e) => onChange("dialogue", e.target.value)}
                            placeholder="（可选）输入台词..."
                            className="text-sm"
                        />
                    ) : (
                        <div className="p-3 rounded-lg bg-muted/50 text-sm min-h-[36px] flex items-center">
                            {panel.dialogue ? (
                                <span className="italic">"{panel.dialogue}"</span>
                            ) : (
                                <span className="text-muted-foreground italic">（无台词）</span>
                            )}
                        </div>
                    )}
                </div>

                {/* Status badges */}
                {!isEditing && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t">
                        {panel.cameraType && (
                            <Badge variant="outline" className="text-xs">
                                <Camera className="h-3 w-3 mr-1" />
                                镜头已设置
                            </Badge>
                        )}
                        {panel.emotion && (
                            <Badge variant="outline" className="text-xs">
                                <Heart className="h-3 w-3 mr-1" />
                                情绪已设置
                            </Badge>
                        )}
                        {panel.dialogue && (
                            <Badge variant="outline" className="text-xs">
                                <MessageCircle className="h-3 w-3 mr-1" />
                                有台词
                            </Badge>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

