"use client";

import { useState } from "react";
import { Button, Card, CardHeader, CardContent, Textarea, Input, Badge } from "@/components/ui";
import { LayoutGrid, Loader2, Camera, MessageCircle, Heart, Save, Edit2, X } from "lucide-react";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/constants";
import { PANEL_UI } from "@/lib/ui-constants";
import { cn } from "@/lib/utils";
import Image from "next/image";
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
    const cameraLabel = CAMERA_TYPES.find((c) => c.value === panel.cameraType)?.label;
    const emotionData = EMOTIONS.find((e) => e.value === panel.emotion);

    return (
        <Card
            className={cn(
                "transition-all hover:shadow-md overflow-hidden",
                isEditing && "ring-2 ring-primary shadow-lg",
                hasUnsavedChanges && !isEditing && "ring-1 ring-yellow-500/50"
            )}
        >
            {/* Compact header */}
            <CardHeader className="py-2.5 px-3 border-b bg-muted/30">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="h-6 w-6 rounded-md bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                            {index + 1}
                        </span>
                        <span className="text-sm font-medium text-foreground">{PANEL_UI.LABEL} {index + 1}</span>
                        {hasUnsavedChanges && !isEditing && (
                            <span className="h-1.5 w-1.5 rounded-full bg-yellow-500" title={PANEL_UI.UNSAVED} />
                        )}
                    </div>
                    {isEditing ? (
                        <div className="flex gap-1">
                            <Button size="sm" onClick={onSave} disabled={isSaving} className="h-7 px-2 text-xs">
                                {isSaving ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                    <Save className="h-3 w-3" />
                                )}
                            </Button>
                            <Button size="sm" variant="ghost" onClick={onCancel} className="h-7 px-2">
                                <X className="h-3 w-3" />
                            </Button>
                        </div>
                    ) : (
                        <Button size="sm" variant="ghost" onClick={onEdit} className="h-7 px-2 text-xs gap-1">
                            <Edit2 className="h-3 w-3" />
                            {PANEL_UI.EDIT}
                        </Button>
                    )}
                </div>
            </CardHeader>

            <CardContent className="p-3 space-y-3">
                {/* Panel image with dialogue overlay */}
                <div className="aspect-[4/3] rounded-lg bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center border border-border overflow-hidden relative group">
                    {panel.imageUrl ? (
                        <>
                            <Image
                                src={panel.imageUrl}
                                alt={`Panel ${index + 1}`}
                                fill
                                className="object-cover"
                                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                            />
                            {/* Dialogue overlay on image */}
                            {panel.dialogue && !isEditing && (
                                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent p-3 pt-6">
                                    <p className="text-white text-sm font-medium line-clamp-2 text-shadow">
                                        "{panel.dialogue}"
                                    </p>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="text-center">
                            <LayoutGrid className="h-6 w-6 text-muted-foreground mx-auto mb-1" />
                            <span className="text-xs text-muted-foreground">{PANEL_UI.PENDING_GENERATION}</span>
                        </div>
                    )}
                </div>

                {isEditing ? (
                    /* Editing mode: show all fields */
                    <div className="space-y-3">
                        {/* Action */}
                        <div>
                            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{PANEL_UI.ACTION_LABEL}</label>
                            <Textarea
                                value={panel.action}
                                onChange={(e) => onChange("action", e.target.value)}
                                className="min-h-[70px] text-sm resize-none"
                                placeholder={PANEL_UI.ACTION_PLACEHOLDER}
                            />
                        </div>

                        {/* Camera & Emotion */}
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{PANEL_UI.CAMERA_LABEL}</label>
                                <select
                                    value={panel.cameraType || ""}
                                    onChange={(e) => onChange("cameraType", e.target.value)}
                                    className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm focus:ring-2 focus:ring-primary/20"
                                >
                                    <option value="">{PANEL_UI.SELECT_PLACEHOLDER}</option>
                                    {CAMERA_TYPES.map((ct) => (
                                        <option key={ct.value} value={ct.value}>
                                            {ct.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{PANEL_UI.EMOTION_LABEL}</label>
                                <select
                                    value={panel.emotion || ""}
                                    onChange={(e) => onChange("emotion", e.target.value)}
                                    className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm focus:ring-2 focus:ring-primary/20"
                                >
                                    <option value="">{PANEL_UI.SELECT_PLACEHOLDER}</option>
                                    {EMOTIONS.map((em) => (
                                        <option key={em.value} value={em.value}>
                                            {em.emoji} {em.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Dialogue */}
                        <div>
                            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{PANEL_UI.DIALOGUE_LABEL}</label>
                            <Input
                                value={panel.dialogue || ""}
                                onChange={(e) => onChange("dialogue", e.target.value)}
                                placeholder={PANEL_UI.DIALOGUE_PLACEHOLDER}
                                className="h-8 text-sm"
                            />
                        </div>
                    </div>
                ) : (
                    /* View mode: compact display */
                    <div className="space-y-2">
                        {/* Action description - direct text, 2 line clamp */}
                        <p className="text-sm text-foreground/90 line-clamp-2 leading-relaxed">
                            {panel.action || <span className="text-muted-foreground italic">{PANEL_UI.NO_ACTION_DESCRIPTION}</span>}
                        </p>

                        {/* Inline attribute badges */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            {cameraLabel ? (
                                <Badge variant="secondary" className="text-xs h-5 px-1.5 font-normal gap-1">
                                    <Camera className="h-3 w-3" />
                                    {cameraLabel}
                                </Badge>
                            ) : (
                                <Badge variant="outline" className="text-xs h-5 px-1.5 font-normal text-muted-foreground">
                                    <Camera className="h-3 w-3 mr-1" />
                                    {PANEL_UI.NOT_SET}
                                </Badge>
                            )}
                            {emotionData ? (
                                <Badge variant="secondary" className="text-xs h-5 px-1.5 font-normal gap-1">
                                    <span>{emotionData.emoji}</span>
                                    {emotionData.label}
                                </Badge>
                            ) : (
                                <Badge variant="outline" className="text-xs h-5 px-1.5 font-normal text-muted-foreground">
                                    <Heart className="h-3 w-3 mr-1" />
                                    {PANEL_UI.NOT_SET}
                                </Badge>
                            )}
                            {panel.dialogue && (
                                <Badge variant="secondary" className="text-xs h-5 px-1.5 font-normal gap-1">
                                    <MessageCircle className="h-3 w-3" />
                                    {PANEL_UI.HAS_DIALOGUE}
                                </Badge>
                            )}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
