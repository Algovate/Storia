"use client";


import { Button, Card, CardHeader, CardContent, Textarea, Input, Badge } from "@/components/ui";
import { LayoutGrid, Loader2, Camera, MessageCircle, Heart, Save, Edit2, X, Music } from "lucide-react";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/config/constants";
import { PANEL_UI } from "@/lib/config/constants";
import { cn } from "@/lib/infra/utils";
import Image from "next/image";
import type { Panel, SoundDesignSpec } from "@/types/episode";
import { BGM_LIBRARY, SFX_LIBRARY } from "@/lib/audio/bgm/library";
import { AudioTimelineEditor } from "@/components/episode/audio/AudioTimelineEditor";
import { AudioGuard } from "@/components/common/AudioGuard";

interface PanelEditCardProps {
    panel: Panel;
    isEditing: boolean;
    isSaving: boolean;
    hasUnsavedChanges: boolean;
    onEdit: () => void;
    onCancel: () => void;
    onSave: () => void;
    onChange: (field: string, value: string) => void;
    onAIPlan?: () => Promise<void>;
}

export function PanelEditCard({
    panel,
    isEditing,
    isSaving,
    hasUnsavedChanges,
    onEdit,
    onCancel,
    onSave,
    onChange,
    onAIPlan,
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
                            {panel.order + 1}
                        </span>
                        <span className="text-sm font-medium text-foreground">{PANEL_UI.LABEL} {panel.order + 1}</span>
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
                                alt={`Panel ${panel.order + 1}`}
                                fill
                                className="object-cover"
                                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                            />
                            {/* Dialogue overlay on image */}
                            {panel.dialogue && !isEditing && (
                                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent p-3 pt-6">
                                    <p className="text-white text-sm font-medium line-clamp-2 text-shadow">
                                        &quot;{panel.dialogue}&quot;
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

                        {/* Cinematic Parameters */}
                        <div className="pt-2 border-t border-border/50">
                            <label className="text-xs font-medium text-muted-foreground mb-2 block">镜头摄影参数</label>
                            <div className="grid grid-cols-3 gap-2">
                                <div>
                                    <span className="text-[10px] uppercase text-muted-foreground tracking-wider mb-1 block">时间段</span>
                                    <select
                                        value={panel.timeOfDay || ""}
                                        onChange={(e) => onChange("timeOfDay", e.target.value)}
                                        className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm focus:ring-2 focus:ring-primary/20"
                                    >
                                        <option value="">自动</option>
                                        <option value="golden_hour">🌅 黄金时刻</option>
                                        <option value="blue_hour">🌆 蓝调时刻</option>
                                        <option value="noon">☀️ 正午</option>
                                        <option value="night">🌙 夜晚</option>
                                        <option value="overcast">☁️ 阴天</option>
                                    </select>
                                </div>
                                <div>
                                    <span className="text-[10px] uppercase text-muted-foreground tracking-wider mb-1 block">焦距</span>
                                    <select
                                        value={panel.focalLength || ""}
                                        onChange={(e) => onChange("focalLength", e.target.value)}
                                        className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm focus:ring-2 focus:ring-primary/20"
                                    >
                                        <option value="">自动</option>
                                        <option value="16mm">16mm (超广角)</option>
                                        <option value="24mm">24mm (广角)</option>
                                        <option value="35mm">35mm (标准)</option>
                                        <option value="50mm">50mm (自然)</option>
                                        <option value="85mm">85mm (肖像)</option>
                                        <option value="macro">Macro (微距)</option>
                                    </select>
                                </div>
                                <div>
                                    <span className="text-[10px] uppercase text-muted-foreground tracking-wider mb-1 block">景深</span>
                                    <select
                                        value={panel.depthOfField || ""}
                                        onChange={(e) => onChange("depthOfField", e.target.value)}
                                        className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm focus:ring-2 focus:ring-primary/20"
                                    >
                                        <option value="">自动</option>
                                        <option value="shallow">浅景深</option>
                                        <option value="medium">中等景深</option>
                                        <option value="deep">深景深</option>
                                        <option value="bokeh">✨ 焦外虚化</option>
                                    </select>
                                </div>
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


                        {/* Audio (BGM & SFX) */}
                        <div className="pt-2 border-t border-border">
                            <label className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1">
                                <Music className="h-3 w-3" />
                                Audio Design
                            </label>

                            {/* BGM Selector */}
                            <div className="mb-2">
                                <span className="text-[10px] uppercase text-muted-foreground tracking-wider mb-1 block">Background Music</span>
                                <select
                                    className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm focus:ring-2 focus:ring-primary/20"
                                    value={(() => {
                                        try {
                                            const spec = (panel.soundDesignSpec || {}) as SoundDesignSpec;
                                            if (spec.bgm?.action === 'start') return spec.bgm.trackId || "";
                                            if (spec.bgm?.action === 'stop') return "STOP";
                                            return ""; // Continue (default)
                                        } catch { return ""; }
                                    })()}
                                    onChange={(e) => {
                                        try {
                                            // Handle shallow copy carefully
                                            const currentSpec = (panel.soundDesignSpec || {}) as SoundDesignSpec;
                                            const spec: SoundDesignSpec = { ...currentSpec };

                                            const val = e.target.value;

                                            if (val === "") {
                                                delete spec.bgm; // Default to continue/none
                                            } else if (val === "STOP") {
                                                spec.bgm = { action: 'stop', mood: '' };
                                            } else {
                                                const track = BGM_LIBRARY.find(t => t.id === val);
                                                spec.bgm = { action: 'start', trackId: val, volume: 0.3, mood: track?.mood || 'calm' };
                                            }
                                            // Note: Panel type expects object, but onChange expects string. 
                                            // Ideally we should update the type or the handler.
                                            // Assuming the parent handles the parsing if strictly typed only in UI.
                                            // BUT wait, onChange takes value: string.
                                            onChange("soundDesignSpec", JSON.stringify(spec));
                                        } catch { }
                                    }}
                                >
                                    <option value="">Continue Previous</option>
                                    <option value="STOP">Stop Music</option>
                                    <optgroup label="Select Track">
                                        {BGM_LIBRARY.map(bgm => (
                                            <option key={bgm.id} value={bgm.id}>{bgm.name} ({bgm.mood})</option>
                                        ))}
                                    </optgroup>
                                </select>
                            </div>

                            {/* SFX Selector (Simple Toggle for MVP) */}
                            <div>
                                <span className="text-[10px] uppercase text-muted-foreground tracking-wider mb-1 block">Sound Effects</span>
                                <div className="flex flex-wrap gap-1.5">
                                    {SFX_LIBRARY.map(sfx => {
                                        const isSelected = (() => {
                                            try {
                                                const spec = (panel.soundDesignSpec || {}) as SoundDesignSpec;
                                                return spec.soundEffects?.some(s => s.trackId === sfx.id);
                                            } catch { return false; }
                                        })();

                                        return (
                                            <Badge
                                                key={sfx.id}
                                                variant={isSelected ? "default" : "outline"}
                                                className="cursor-pointer hover:bg-primary/20"
                                                onClick={() => {
                                                    try {
                                                        const currentSpec = (panel.soundDesignSpec || {}) as SoundDesignSpec;
                                                        const spec: SoundDesignSpec = {
                                                            ...currentSpec,
                                                            soundEffects: [...(currentSpec.soundEffects || [])]
                                                        };

                                                        if (isSelected) {
                                                            spec.soundEffects = spec.soundEffects?.filter(s => s.trackId !== sfx.id);
                                                        } else {
                                                            if (!spec.soundEffects) spec.soundEffects = [];
                                                            spec.soundEffects.push({
                                                                type: sfx.category || 'ambient',
                                                                trackId: sfx.id,
                                                                triggerTime: 0, // Default to start
                                                                volume: 0.8
                                                            });
                                                        }
                                                        onChange("soundDesignSpec", JSON.stringify(spec));
                                                    } catch { }
                                                }}
                                            >
                                                {sfx.name}
                                            </Badge>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Audio V2: Timeline Editor */}
                            <div className="mt-4 pt-2 border-t border-border/50">
                                <span className="text-[10px] uppercase text-muted-foreground tracking-wider mb-2 block flex items-center gap-1">
                                    <MessageCircle className="w-3 h-3" />
                                    Speech Timeline (V2)
                                </span>
                                <div className="rounded-md overflow-hidden border border-border">
                                    <AudioTimelineEditor
                                        panel={panel as any} // Cast to satisfy simple interface
                                        spec={(panel.soundDesignSpec || {}) as SoundDesignSpec}
                                        onUpdate={(newSpec) => {
                                            onChange("soundDesignSpec", JSON.stringify(newSpec));
                                        }}
                                        onAIPlan={onAIPlan}
                                    />
                                </div>
                            </div>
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

                        {/* Audio Badge in View Mode - Only show when audio is enabled */}
                        <AudioGuard>
                            {(panel.soundDesignSpec) && (
                                <div className="mt-2 pt-2 border-t border-border/50 flex gap-1 items-center">
                                    <Music className="h-3 w-3 text-muted-foreground" />
                                    <span className="text-[10px] text-muted-foreground truncate max-w-[150px]">
                                        {(() => {
                                            try {
                                                const spec = (panel.soundDesignSpec || {}) as SoundDesignSpec;
                                                const parts = [];
                                                if (spec.bgm?.action === 'start') {
                                                    const track = BGM_LIBRARY.find(t => t.id === spec.bgm?.trackId);
                                                    if (track) parts.push(`♫ ${track.name}`);
                                                }
                                                if (spec.soundEffects?.length) {
                                                    parts.push(`${spec.soundEffects.length} SFX`);
                                                }
                                                return parts.join(' • ') || "";
                                            } catch { return ""; }
                                        })()}
                                    </span>
                                </div>
                            )}
                        </AudioGuard>
                    </div>
                )}
            </CardContent>
        </Card >
    );
}
