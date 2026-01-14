"use client";

import Image from "next/image";
import { Button, Badge, Textarea, Input } from "@/components/ui";
import { CompactSelect } from "@/components/ui/CompactSelect";
import {
    MapPin, Edit2, Save, Loader2, Check, Wand2,
    ChevronDown, ChevronUp, X, Eye, Film, ShieldCheck, Package
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CAMERA_TYPES } from "@/lib/constants";
import type { Scene, EpisodeLocation } from "@/types/episode";

// ============================================================================
// Types
// ============================================================================

export interface SceneReferenceImage {
    id: string;
    imageUrl: string;
    thumbnailUrl?: string | null;
    isConfirmed: boolean;
}

export interface SceneCardProps {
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
    onChange: (field: string | Partial<Scene>, value?: string | null) => void;
    onGenerateRef?: () => void;
    onConfirmRef?: () => void;
    onImageClick?: () => void;
    locations?: EpisodeLocation[];
}

// ============================================================================
// Helper Functions
// ============================================================================

interface EvidenceRef {
    id: string;
    content: string;
}

function parseEvidenceRefs(raw?: string | null): EvidenceRef[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            // New format: object array with id and content
            if (parsed.length > 0 && typeof parsed[0] === 'object' && 'id' in parsed[0] && 'content' in parsed[0]) {
                return parsed;
            }
            // Legacy format: string array - convert to structured format
            return parsed.map((item, idx) => {
                const str = String(item).trim();
                if (!str) return null;
                const match = str.match(/^(E\d+):\s*(.+)$/);
                return match
                    ? { id: match[1], content: match[2].trim() }
                    : { id: `E${idx + 1}`, content: str };
            }).filter((ref): ref is EvidenceRef => ref !== null);
        }
    } catch {
        return raw.split(/[\n]/)
            .map((line, idx) => {
                const trimmed = line.trim();
                if (!trimmed) return null;
                const match = trimmed.match(/^(E\d+):\s*(.+)$/);
                return match
                    ? { id: match[1], content: match[2].trim() }
                    : { id: `E${idx + 1}`, content: trimmed };
            })
            .filter((ref): ref is EvidenceRef => ref !== null);
    }
    return [];
}

export function parseStringArray(raw?: string | null): string[] {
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
}

export function serializeStringArray(value: string): string | null {
    const items = value
        .split(/[\n,]/)
        .map((item) => item.trim())
        .filter(Boolean);
    return items.length ? JSON.stringify(items) : null;
}

function getCameraLabel(cameraType?: string | null) {
    if (!cameraType) return null;
    return CAMERA_TYPES.find((c) => c.value === cameraType)?.label || cameraType;
}

// ============================================================================
// Component
// ============================================================================

export function SceneCard({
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
    locations = [],
}: SceneCardProps) {
    const hasRef = !!scene.referenceImage?.imageUrl;
    const refConfirmed = scene.referenceImage?.isConfirmed;
    const panelCount = scene.panels?.length || 0;
    const generatedPanels = scene.panels?.filter(p => p.imageUrl).length || 0;
    const evidenceRefs = parseEvidenceRefs(scene.evidenceRefs);
    // Temporary state for UI only?
    // No, we use Popover component which has its own state if controlled, or we can use local state.
    // We need to import useState if we want to control the popover open state?
    // But in the previous edit I used an Uncontrolled Popover or passed open state?
    // Ah, I missed adding `useState` for the popover if I wanted a controlled one, OR I just use the default.
    // In the replacement content I wrote: `<Popover ...>` without state props? 
    // Wait, I wrote `<Popover open={openLocationCombobox} onOpenChange={setOpenLocationCombobox}>` but I didn't verify if I have that state variable.
    // I probably DON'T have `openLocationCombobox`. I need to add it.

    // BUT, for the second implementation (Input + Button), I didn't use state for `Popover`. I just used `<Popover>`. 
    // Wait, let's check the previous tool call content "ReplacementContent".
    // "Content contains ... <Popover> ... <PopoverTrigger> ... </Popover>".
    // So it's uncontrolled. That works.

    // However, I still need `locations` in the signature.

    return (
        <div
            className={cn(
                "relative rounded-xl overflow-hidden border",
                "bg-card card-hover",
                refConfirmed && "ring-1 ring-green-500/50 border-green-500/50 bg-green-50/5 dark:bg-green-900/10",
                isExpanded && "ring-1 ring-primary/20",
                "group"
            )}
        >
            {/* Collapsed Header */}
            <div
                className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={onToggleExpand}
            >
                {/* Thumbnail */}
                <div className="relative h-14 w-14 rounded-full overflow-hidden shrink-0 border bg-muted/50 shadow-sm ring-2 ring-background group-hover:scale-105 transition-transform duration-300">
                    {hasRef && scene.referenceImage?.thumbnailUrl ? (
                        <Image
                            src={scene.referenceImage.thumbnailUrl}
                            alt={`Scene ${index + 1}`}
                            fill
                            className="object-cover"
                            sizes="56px"
                        />
                    ) : (
                        <div className="absolute inset-0 flex items-center justify-center bg-muted/30">
                            {isGeneratingRef ? (
                                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                            ) : (
                                <MapPin className="h-6 w-6 text-muted-foreground/20" />
                            )}
                        </div>
                    )}

                    {/* Status indicator */}
                    {refConfirmed && (
                        <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-green-500 flex items-center justify-center border-[1.5px] border-white dark:border-zinc-900 shadow-sm">
                            <Check className="h-2.5 w-2.5 text-white" />
                        </div>
                    )}
                    {hasRef && !refConfirmed && (
                        <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-amber-400 flex items-center justify-center border-[1.5px] border-white dark:border-zinc-900 animate-pulse shadow-sm" />
                    )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
                    <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm truncate text-foreground/90">{scene.name || `场景 ${index + 1}`}</h4>
                        {panelCount > 0 && (
                            <Badge variant="secondary" className="h-4 px-1.5 text-[9px] bg-cyan-500/10 text-cyan-600 border-cyan-500/30">
                                <Film className="h-2.5 w-2.5 mr-0.5" />
                                {generatedPanels}/{panelCount}
                            </Badge>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
                        {scene.setting && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/70 px-1.5 py-0.5">
                                <MapPin className="h-3 w-3" />
                                {scene.setting}
                            </span>
                        )}
                        {scene.mood && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/70 px-1.5 py-0.5">
                                {scene.mood}
                            </span>
                        )}
                        {scene.sceneReason && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/70 px-1.5 py-0.5">
                                <ShieldCheck className="h-3 w-3" />
                                已记录理由
                            </span>
                        )}
                        {scene.items && scene.items.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/70 px-1.5 py-0.5">
                                <Package className="h-3 w-3" />
                                {scene.items.length} 物品
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5 leading-snug">
                        {scene.description}
                    </p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    {onGenerateRef && (
                        <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 rounded-full hover:bg-muted"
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
                <div className="border-t p-4 space-y-4 animate-in slide-in-from-top-2 duration-200 bg-muted/10">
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
                                    <div className="flex gap-2 items-start">
                                        <div className="flex-1">
                                            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">地点名称</label>
                                            <Input
                                                value={scene.setting || ""}
                                                onChange={(e) => {
                                                    onChange("setting", e.target.value || null);
                                                    // Automatically unlink if user manually edits the text, 
                                                    // unless it still matches the linked location (too complex, just unlink)
                                                    if (scene.episodeLocationId) {
                                                        onChange("episodeLocationId", null);
                                                    }
                                                }}
                                                placeholder="如: 街道、教室..."
                                                className="h-9 text-sm mt-1.5"
                                            />
                                        </div>
                                        <div className="w-[140px]">
                                            <CompactSelect
                                                label="关联库 (可选)"
                                                value={scene.episodeLocationId || ""}
                                                options={[
                                                    { value: "", label: "不关联" },
                                                    ...locations.map((l: any) => ({
                                                        value: l.id,
                                                        label: l.name,
                                                        description: l.description ? (l.description.slice(0, 15) + (l.description.length > 15 ? "..." : "")) : undefined
                                                    }))
                                                ]}
                                                onChange={(val) => {
                                                    if (val) {
                                                        const loc = locations.find((l: any) => l.id === val);
                                                        // Use batch update to ensure both fields are updated together
                                                        onChange({
                                                            episodeLocationId: val,
                                                            setting: loc ? (loc.setting || loc.name) : (scene.setting || "")
                                                        });
                                                    } else {
                                                        onChange("episodeLocationId", null);
                                                    }
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">来源证据</label>
                                <Textarea
                                    value={parseEvidenceRefs(scene.evidenceRefs).map(ref => `${ref.id}: ${ref.content}`).join("\n")}
                                    onChange={(e) => {
                                        const items = e.target.value.split("\n")
                                            .map((line, idx) => {
                                                const trimmed = line.trim();
                                                if (!trimmed) return null;
                                                const match = trimmed.match(/^(E\d+):\s*(.+)$/);
                                                return match
                                                    ? { id: match[1], content: match[2].trim() }
                                                    : { id: `E${idx + 1}`, content: trimmed };
                                            })
                                            .filter(Boolean);
                                        onChange("evidenceRefs", items.length ? JSON.stringify(items) : null);
                                    }}
                                    placeholder="格式：E1: 实际原文内容...（每行一条，自动解析编号）"
                                    className="min-h-[70px] text-sm mt-1 resize-none"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">

                                <div>
                                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">场景理由</label>
                                    <Textarea
                                        value={scene.sceneReason || ""}
                                        onChange={(e) => onChange("sceneReason", e.target.value || null)}
                                        placeholder="叙事/情绪/转折作用..."
                                        className="min-h-[60px] text-sm mt-1 resize-none"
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
                                    <Badge variant="secondary" className="text-xs bg-indigo-500/10 text-indigo-600 border-indigo-500/30">
                                        氛围: {scene.mood}
                                    </Badge>
                                )}
                                {scene.setting && (
                                    <Badge variant="secondary" className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/30">
                                        地点: {scene.setting}
                                    </Badge>
                                )}
                                {scene.items && scene.items.length > 0 && scene.items.map(item => (
                                    <Badge key={item.id} variant="outline" className="text-xs border-amber-500/30 text-amber-600 bg-amber-500/5">
                                        <Package className="h-3 w-3 mr-1" />
                                        {item.name}
                                    </Badge>
                                ))}
                            </div>

                            {(scene.evidenceNote || evidenceRefs.length > 0 || scene.sceneReason) && (
                                <div className="rounded-lg border border-border/60 bg-background/70 p-3 space-y-2">
                                    <div className="flex items-center justify-between text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                        <span>来源与理由</span>
                                        <span className="text-[9px] text-muted-foreground/70">Traceability</span>
                                    </div>
                                    {evidenceRefs.length > 0 && (
                                        <div className="flex flex-wrap gap-1">
                                            {evidenceRefs.map((ref, idx) => (
                                                <span key={`${ref.id}-${idx}`} className="text-[10px] px-1.5 py-0.5 rounded-full border border-border/60 bg-muted/40 text-muted-foreground">
                                                    {ref.id}: {ref.content}
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    {scene.sceneReason && (
                                        <p className="text-xs text-foreground/80">理由：{scene.sceneReason}</p>
                                    )}
                                </div>
                            )}

                            {panelCount > 0 && (
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                        <span>分镜概览</span>
                                        <span className="text-[9px] text-muted-foreground/70">{panelCount} 个分镜</span>
                                    </div>
                                    <div className="grid gap-2">
                                        {scene.panels?.map((panel, panelIdx) => {
                                            const cameraLabel = getCameraLabel(panel.cameraType);
                                            const panelEvidenceRefs = parseEvidenceRefs(panel.evidenceRefs);
                                            return (
                                                <div
                                                    key={panel.id}
                                                    className="rounded-lg border border-border/60 bg-background/70 p-2.5 space-y-2"
                                                >
                                                    <div className="flex items-start gap-2">
                                                        <div className="h-6 w-6 rounded-md bg-primary/10 flex items-center justify-center text-[10px] font-semibold text-primary">
                                                            {panelIdx + 1}
                                                        </div>
                                                        <div className="flex-1 space-y-1">
                                                            <p className="text-xs text-foreground/90 leading-relaxed">
                                                                {panel.action || "未填写分镜动作描述"}
                                                            </p>
                                                            <div className="flex flex-wrap gap-1">
                                                                {cameraLabel && (
                                                                    <span className="text-[10px] px-1.5 py-0.5 rounded-full border border-border/60 bg-muted/40 text-muted-foreground">
                                                                        {cameraLabel}
                                                                    </span>
                                                                )}
                                                                {panel.emotion && (
                                                                    <span className="text-[10px] px-1.5 py-0.5 rounded-full border border-border/60 bg-muted/40 text-muted-foreground">
                                                                        情绪: {panel.emotion}
                                                                    </span>
                                                                )}
                                                                {panel.charactersOnScreen && (
                                                                    <span className="text-[10px] px-1.5 py-0.5 rounded-full border border-border/60 bg-muted/40 text-muted-foreground">
                                                                        出镜: {parseStringArray(panel.charactersOnScreen).join("、") || "未填写"}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className="h-10 w-16 rounded-md border border-border/60 bg-muted/40 overflow-hidden">
                                                            {panel.imageUrl ? (
                                                                <Image
                                                                    src={panel.imageUrl}
                                                                    alt={`Panel ${panelIdx + 1}`}
                                                                    width={64}
                                                                    height={40}
                                                                    className="h-full w-full object-cover"
                                                                />
                                                            ) : (
                                                                <div className="h-full w-full flex items-center justify-center text-[10px] text-muted-foreground/60">
                                                                    未生成
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                    {(panel.dialogue || panel.narration) && (
                                                        <p className="text-[11px] text-muted-foreground">
                                                            {panel.dialogue || panel.narration}
                                                        </p>
                                                    )}
                                                    {(panel.shotReason || panelEvidenceRefs.length > 0) && (
                                                        <div className="text-[10px] text-muted-foreground space-y-1">
                                                            {panelEvidenceRefs.length > 0 && (
                                                                <div className="flex flex-wrap gap-1">
                                                                    {panelEvidenceRefs.map((ref, tagIdx) => (
                                                                        <span key={`${panel.id}-e-${tagIdx}`} className="px-1.5 py-0.5 rounded-full border border-border/60 bg-muted/40">
                                                                            {ref.id}: {ref.content}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                            {panel.shotReason && <div>理由：{panel.shotReason}</div>}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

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
