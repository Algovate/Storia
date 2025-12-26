"use client";

import Image from "next/image";
import { useState } from "react";
import { Button, Badge, Textarea, Input } from "@/components/ui";
import {
    MapPin, Edit2, Save, Loader2, Wand2, Check,
    ChevronDown, ChevronUp, X, Eye, Film
} from "lucide-react";
import { cn } from "@/lib/utils";

// ============================================================================
// Types
// ============================================================================

interface SceneReferenceImage {
    id: string;
    imageUrl: string;
    thumbnailUrl?: string | null;
    isConfirmed: boolean;
}

interface Scene {
    id: string;
    order: number;
    description: string;
    mood?: string | null;
    setting?: string | null;
    panels?: Array<{ id: string; imageUrl?: string | null }>;
    referenceImage?: SceneReferenceImage | null;
}

interface SceneListProps {
    scenes: Scene[];
    editingId: string | null;
    savingId: string | null;
    generatingRefId?: string | null;
    isBatchGenerating?: boolean;
    onEdit: (sceneId: string) => void;
    onCancel: () => void;
    onSave: (sceneId: string) => void;
    onChange: (sceneId: string, field: string, value: string | null) => void;
    hasChanges: (sceneId: string) => boolean;
    onGenerateRef?: (sceneId: string) => void;
    onConfirmRef?: (sceneId: string) => void;
    onBatchGenerateRef?: () => void;
    onBatchConfirmRef?: () => void;
    onImageClick?: (sceneId: string) => void;
}

interface SceneCardProps {
    scene: Scene;
    index: number;
    isExpanded: boolean;
    isEditing: boolean;
    isSaving: boolean;
    isGeneratingRef: boolean;
    hasUnsaved: boolean;
    onToggleExpand: () => void;
    onEdit: () => void;
    onCancel: () => void;
    onSave: () => void;
    onChange: (field: string, value: string | null) => void;
    onGenerateRef?: () => void;
    onConfirmRef?: () => void;
    onImageClick?: () => void;
}

// ============================================================================
// Sub-components
// ============================================================================

function EmptyState() {
    return (
        <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="h-12 w-12 rounded-full bg-muted/50 flex items-center justify-center mb-3">
                <MapPin className="h-6 w-6 text-muted-foreground/50" />
            </div>
            <p className="text-xs text-muted-foreground">
                解析故事后自动生成场景
            </p>
        </div>
    );
}

function SceneCard({
    scene,
    index,
    isExpanded,
    isEditing,
    isSaving,
    isGeneratingRef,
    hasUnsaved,
    onToggleExpand,
    onEdit,
    onCancel,
    onSave,
    onChange,
    onGenerateRef,
    onConfirmRef,
    onImageClick,
}: SceneCardProps) {
    const hasRef = !!scene.referenceImage?.imageUrl;
    const refConfirmed = scene.referenceImage?.isConfirmed;
    const panelCount = scene.panels?.length || 0;
    const generatedPanels = scene.panels?.filter(p => p.imageUrl).length || 0;

    return (
        <div
            className={cn(
                "relative rounded-xl overflow-hidden border transition-all duration-300",
                "bg-card hover:shadow-lg",
                refConfirmed && "ring-2 ring-green-500/30 border-green-500/50",
                isExpanded && "shadow-xl"
            )}
        >
            {/* Collapsed Header */}
            <div
                className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={onToggleExpand}
            >
                {/* Thumbnail */}
                <div className="relative h-14 w-14 rounded-lg overflow-hidden shrink-0 border bg-muted/50">
                    {hasRef && scene.referenceImage?.thumbnailUrl ? (
                        <Image
                            src={scene.referenceImage.thumbnailUrl}
                            alt={`Scene ${index + 1}`}
                            fill
                            className="object-cover"
                            sizes="56px"
                        />
                    ) : (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
                            {isGeneratingRef ? (
                                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                            ) : (
                                <>
                                    <MapPin className="h-4 w-4 text-muted-foreground/30" />
                                    <span className="text-[10px] font-bold text-muted-foreground/50 font-mono">{index + 1}</span>
                                </>
                            )}
                        </div>
                    )}
                    {/* Status indicator */}
                    {refConfirmed && (
                        <div className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-green-500 flex items-center justify-center border-2 border-card">
                            <Check className="h-2.5 w-2.5 text-white" />
                        </div>
                    )}
                    {hasRef && !refConfirmed && (
                        <div className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-yellow-500 animate-pulse border-2 border-card" />
                    )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-sm">场景 {index + 1}</h4>
                        {panelCount > 0 && (
                            <Badge variant="secondary" className="h-4 px-1.5 text-[9px] bg-cyan-500/10 text-cyan-600 border-cyan-500/30">
                                <Film className="h-2.5 w-2.5 mr-0.5" />
                                {generatedPanels}/{panelCount}
                            </Badge>
                        )}
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                        {scene.description}
                    </p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0">
                    {onGenerateRef && (
                        <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={(e) => {
                                e.stopPropagation();
                                onGenerateRef();
                            }}
                            disabled={isGeneratingRef}
                            title={hasRef ? "重新生成" : "生成场景图"}
                        >
                            {isGeneratingRef ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                        </Button>
                    )}
                    {hasRef && !refConfirmed && onConfirmRef && (
                        <Button
                            size="icon"
                            className="h-7 w-7 bg-green-600 hover:bg-green-700 text-white"
                            onClick={(e) => {
                                e.stopPropagation();
                                onConfirmRef();
                            }}
                            title="确认场景图"
                        >
                            <Check className="h-3.5 w-3.5" />
                        </Button>
                    )}
                    {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                </div>
            </div>

            {/* Expanded Content */}
            {isExpanded && (
                <div className="border-t p-4 space-y-4 animate-in slide-in-from-top-2 duration-200">
                    {/* Full Reference Image */}
                    {hasRef && scene.referenceImage?.imageUrl && (
                        <div
                            className="relative aspect-video rounded-lg overflow-hidden bg-muted cursor-pointer hover:opacity-90 transition-opacity"
                            onClick={onImageClick}
                        >
                            <Image
                                src={scene.referenceImage.imageUrl}
                                alt={`Scene ${index + 1}`}
                                fill
                                className="object-cover"
                                sizes="300px"
                            />
                            <div className="absolute inset-0 flex items-center justify-center bg-black/0 hover:bg-black/30 transition-colors">
                                <Eye className="h-8 w-8 text-white opacity-0 hover:opacity-100 transition-opacity" />
                            </div>
                        </div>
                    )}

                    {/* Scene Info / Edit Form */}
                    {isEditing ? (
                        <div className="space-y-3">
                            <div>
                                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">场景描述</label>
                                <Textarea
                                    value={scene.description}
                                    onChange={(e) => onChange("description", e.target.value)}
                                    placeholder="场景描述..."
                                    className="min-h-[80px] text-sm mt-1 resize-none"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">氛围</label>
                                    <Input
                                        value={scene.mood || ""}
                                        onChange={(e) => onChange("mood", e.target.value || null)}
                                        placeholder="如: 紧张、温馨..."
                                        className="h-8 text-sm mt-1"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">地点</label>
                                    <Input
                                        value={scene.setting || ""}
                                        onChange={(e) => onChange("setting", e.target.value || null)}
                                        placeholder="如: 街道、教室..."
                                        className="h-8 text-sm mt-1"
                                    />
                                </div>
                            </div>
                            <div className="flex gap-2 pt-2">
                                <Button variant="outline" size="sm" className="flex-1" onClick={onCancel}>
                                    <X className="h-3 w-3 mr-1" />
                                    取消
                                </Button>
                                <Button
                                    size="sm"
                                    className="flex-1 bg-primary"
                                    onClick={onSave}
                                    disabled={isSaving || !hasUnsaved}
                                >
                                    {isSaving ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Save className="h-3 w-3 mr-1" />}
                                    保存
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {/* Description */}
                            <div>
                                <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">场景描述</div>
                                <p className="text-sm text-foreground/90 leading-relaxed">{scene.description}</p>
                            </div>

                            {/* Mood & Setting */}
                            <div className="flex gap-2 flex-wrap">
                                {scene.mood && (
                                    <Badge variant="secondary" className="text-xs bg-purple-500/10 text-purple-600 border-purple-500/30">
                                        氛围: {scene.mood}
                                    </Badge>
                                )}
                                {scene.setting && (
                                    <Badge variant="secondary" className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/30">
                                        地点: {scene.setting}
                                    </Badge>
                                )}
                            </div>

                            {/* Edit Button */}
                            <Button
                                variant="outline"
                                size="sm"
                                className="w-full"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onEdit();
                                }}
                            >
                                <Edit2 className="h-3 w-3 mr-1.5" />
                                编辑场景
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

// ============================================================================
// Main Component
// ============================================================================

export function SceneList({
    scenes,
    editingId,
    savingId,
    generatingRefId,
    isBatchGenerating,
    onEdit,
    onCancel,
    onSave,
    onChange,
    hasChanges,
    onGenerateRef,
    onConfirmRef,
    onBatchGenerateRef,
    onBatchConfirmRef,
    onImageClick,
}: SceneListProps) {
    const [expandedId, setExpandedId] = useState<string | null>(null);

    if (scenes.length === 0) {
        return <EmptyState />;
    }

    const totalPanels = scenes.reduce((acc, s) => acc + (s.panels?.length || 0), 0);
    const generatedPanels = scenes.reduce((acc, s) => acc + (s.panels?.filter(p => p.imageUrl).length || 0), 0);
    const confirmedRefs = scenes.filter(s => s.referenceImage?.isConfirmed).length;
    const pendingRefs = scenes.filter(s => s.referenceImage?.imageUrl && !s.referenceImage?.isConfirmed).length;
    const missingRefs = scenes.filter(s => !s.referenceImage?.imageUrl).length;
    const hasAllRefs = confirmedRefs === scenes.length && scenes.length > 0;

    return (
        <div className="space-y-3">
            {/* Header with stats */}
            <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs font-normal">
                        {scenes.length} 场景
                    </Badge>
                    {totalPanels > 0 && (
                        <Badge variant="secondary" className="text-xs font-normal bg-cyan-500/10 text-cyan-600">
                            {generatedPanels}/{totalPanels} 分镜
                        </Badge>
                    )}
                </div>
                {onGenerateRef && (
                    <Badge
                        variant="secondary"
                        className={cn(
                            "text-xs font-normal",
                            hasAllRefs ? "bg-green-500/10 text-green-600" : ""
                        )}
                    >
                        {confirmedRefs}/{scenes.length} 母图
                    </Badge>
                )}
            </div>

            {/* Batch Actions */}
            {(onBatchGenerateRef || onBatchConfirmRef) && (
                <div className="flex gap-2">
                    {onBatchGenerateRef && missingRefs > 0 && (
                        <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 h-8 text-xs"
                            onClick={onBatchGenerateRef}
                            disabled={isBatchGenerating}
                        >
                            {isBatchGenerating ? (
                                <Loader2 className="h-3 w-3 mr-1.5 animate-spin" />
                            ) : (
                                <Wand2 className="h-3 w-3 mr-1.5" />
                            )}
                            批量生成 ({missingRefs})
                        </Button>
                    )}
                    {onBatchConfirmRef && pendingRefs > 0 && (
                        <Button
                            size="sm"
                            className="flex-1 h-8 text-xs bg-green-600 hover:bg-green-700 text-white"
                            onClick={onBatchConfirmRef}
                        >
                            <Check className="h-3 w-3 mr-1.5" />
                            全部确认 ({pendingRefs})
                        </Button>
                    )}
                </div>
            )}

            {/* Scene Cards */}
            <div className="space-y-2">
                {scenes.map((scene, idx) => (
                    <SceneCard
                        key={scene.id}
                        scene={scene}
                        index={idx}
                        isExpanded={expandedId === scene.id}
                        isEditing={editingId === scene.id}
                        isSaving={savingId === scene.id}
                        isGeneratingRef={generatingRefId === scene.id}
                        hasUnsaved={hasChanges(scene.id)}
                        onToggleExpand={() => setExpandedId(expandedId === scene.id ? null : scene.id)}
                        onEdit={() => onEdit(scene.id)}
                        onCancel={onCancel}
                        onSave={() => onSave(scene.id)}
                        onChange={(field, value) => onChange(scene.id, field, value)}
                        onGenerateRef={onGenerateRef ? () => onGenerateRef(scene.id) : undefined}
                        onConfirmRef={onConfirmRef ? () => onConfirmRef(scene.id) : undefined}
                        onImageClick={onImageClick ? () => onImageClick(scene.id) : undefined}
                    />
                ))}
            </div>
        </div>
    );
}
