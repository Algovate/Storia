import { useState, useEffect } from "react";
import { Clock, Camera, Mic, Clapperboard, Maximize2, Edit2, Trash2, Save, X, ChevronDown } from "lucide-react";
import type { ShotTimelinePhase } from "@/types/keyframes";
import { cn } from "@/lib/infra/utils";

interface TimelinePhaseListItemProps {
    phase: ShotTimelinePhase;
    index: number;
    onUpdate: (updates: Partial<ShotTimelinePhase>) => void;
    onRemove: () => void;
}

export function TimelinePhaseListItem({
    phase,
    index,
    onUpdate,
    onRemove
}: TimelinePhaseListItemProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    // Local state for editing fields
    const [editValues, setEditValues] = useState<ShotTimelinePhase>(phase);

    // Sync editValues when phase changes (unless currently editing)
    useEffect(() => {
        if (!isEditing) {
            setEditValues(phase);
        }
    }, [phase, isEditing]);

    const duration = phase.endTime - phase.startTime;
    const label = phase.label.replace(new RegExp(`^(Phase|C|c)\\s*\\d+\\s*[-:${String.fromCharCode(0xFF1A)}]?\\s*`, 'i'), '') || phase.label;

    const handleSave = (e: React.MouseEvent) => {
        e.stopPropagation();
        onUpdate(editValues);
        setIsEditing(false);
    };

    const handleCancel = (e: React.MouseEvent) => {
        e.stopPropagation();
        setEditValues(phase);
        setIsEditing(false);
    };

    // Auto-enter edit mode if the description is empty (newly created)
    useEffect(() => {
        if (!phase.sceneDescription && !phase.action) {
            setIsEditing(true);
            setIsExpanded(true); // Should also expand to see the form
        }
    }, []); // Only check on mount

    return (
        <div className={cn("bg-background transition-colors", isEditing ? "bg-muted/10 ring-1 ring-primary/20 z-10 relative my-1 rounded-sm shadow-sm" : "")}>
            {/* List Item Header */}
            <div
                className="flex items-center gap-2 px-2.5 py-1.5 cursor-pointer hover:bg-muted/30 transition-colors group"
                onClick={() => !isEditing && setIsExpanded(!isExpanded)}
            >
                {/* Phase Number */}
                <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-semibold text-muted-foreground/70 w-8">
                        C{String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="flex items-center gap-0.5 text-[9px] text-muted-foreground/60 font-mono">
                        <Clock className="h-2.5 w-2.5" />
                        {isEditing ? (
                            <input
                                type="number"
                                className="w-8 bg-transparent border-b border-dashed border-muted-foreground/50 text-foreground px-0 py-0 focus:outline-none focus:border-primary text-center"
                                value={editValues.startTime}
                                onChange={(e) => setEditValues({ ...editValues, startTime: parseFloat(e.target.value) || 0 })}
                                onClick={(e) => e.stopPropagation()}
                                step={0.1}
                            />
                        ) : (
                            <span>{phase.startTime.toFixed(1)}s</span>
                        )}
                    </div>
                </div>

                {/* Title / Header Info */}
                <div className="flex-1 min-w-0">
                    {isEditing ? (
                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                            <input
                                className="flex-1 bg-transparent text-[10px] font-semibold border-b border-border/60 focus:border-primary focus:outline-none py-0.5"
                                value={editValues.label}
                                onChange={(e) => setEditValues({ ...editValues, label: e.target.value })}
                                placeholder="镜头标签 / 标题"
                            />
                        </div>
                    ) : (
                        <>
                            <h4 className="text-[10px] font-semibold text-foreground leading-tight truncate">
                                {label}
                            </h4>
                            {!isExpanded && (
                                <p className="text-[9px] text-muted-foreground/70 truncate mt-0.5">
                                    {phase.sceneDescription || phase.action || "..."}
                                </p>
                            )}
                        </>
                    )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 shrink-0">
                    {isEditing ? (
                        <div className="flex items-center gap-1">
                            <button
                                onClick={handleSave}
                                className="p-1 hover:bg-primary/10 text-primary rounded"
                                title="保存"
                            >
                                <Save className="h-3 w-3" />
                            </button>
                            <button
                                onClick={handleCancel}
                                className="p-1 hover:bg-destructive/10 text-destructive/70 rounded"
                                title="取消"
                            >
                                <X className="h-3 w-3" />
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setIsEditing(true);
                                    setIsExpanded(true);
                                }}
                                className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded"
                                title="编辑"
                            >
                                <Edit2 className="h-3 w-3" />
                            </button>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onRemove();
                                }}
                                className="p-1 hover:bg-destructive/10 text-muted-foreground hover:text-destructive rounded"
                                title="删除"
                            >
                                <Trash2 className="h-3 w-3" />
                            </button>
                        </div>
                    )}

                    {!isEditing && (
                        <div className="flex items-center gap-1.5 ml-1 pl-1 border-l border-border/30">
                            <span className="text-[9px] text-muted-foreground/60 font-mono">
                                {duration.toFixed(1)}s
                            </span>
                            <ChevronDown className={cn("h-3 w-3 text-muted-foreground/40 transition-transform duration-200", isExpanded ? "rotate-180" : "")} />
                        </div>
                    )}
                </div>
            </div>

            {/* Expanded Content (Edit Form or Display) */}
            {isExpanded && (
                <div className="px-2.5 pb-2.5 pt-1 space-y-2 bg-muted/20 border-t border-border/30">
                    {isEditing ? (
                        /* Edit Form */
                        <div className="space-y-3 pt-1" onClick={(e) => e.stopPropagation()}>
                            <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                    <label className="text-[9px] font-medium text-muted-foreground">开始时间 (s)</label>
                                    <input
                                        type="number" step={0.1}
                                        className="w-full text-xs px-2 py-1 rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/50"
                                        value={editValues.startTime}
                                        onChange={(e) => setEditValues({ ...editValues, startTime: parseFloat(e.target.value) || 0 })}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] font-medium text-muted-foreground">结束时间 (s)</label>
                                    <input
                                        type="number" step={0.1}
                                        className="w-full text-xs px-2 py-1 rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/50"
                                        value={editValues.endTime}
                                        onChange={(e) => setEditValues({ ...editValues, endTime: parseFloat(e.target.value) || 0 })}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-[9px] font-medium text-muted-foreground flex items-center gap-1">
                                    <Maximize2 className="h-2.5 w-2.5" /> 画面描述
                                </label>
                                <textarea
                                    className="w-full text-xs px-2 py-1.5 rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/50 min-h-[50px] resize-y"
                                    value={editValues.sceneDescription}
                                    onChange={(e) => setEditValues({ ...editValues, sceneDescription: e.target.value })}
                                    placeholder="描述该镜头的视觉画面..."
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-[9px] font-medium text-muted-foreground flex items-center gap-1">
                                    <Clapperboard className="h-2.5 w-2.5" /> 动作
                                </label>
                                <textarea
                                    className="w-full text-xs px-2 py-1.5 rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/50 min-h-[40px] resize-y"
                                    value={editValues.action}
                                    onChange={(e) => setEditValues({ ...editValues, action: e.target.value })}
                                    placeholder="描述角色或物体的动作..."
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                    <label className="text-[9px] font-medium text-muted-foreground flex items-center gap-1">
                                        <Camera className="h-2.5 w-2.5" /> 运镜
                                    </label>
                                    <input
                                        className="w-full text-xs px-2 py-1 rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/50"
                                        value={editValues.cameraInfo}
                                        onChange={(e) => setEditValues({ ...editValues, cameraInfo: e.target.value })}
                                        placeholder="如: Pan Left, Zoom In..."
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-[9px] font-medium text-muted-foreground flex items-center gap-1">
                                    <Mic className="h-2.5 w-2.5" /> 对白 / 旁白
                                </label>
                                <div className="grid grid-cols-1 gap-2">
                                    <input
                                        className="w-full text-xs px-2 py-1 rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/50"
                                        value={editValues.dialogue || ""}
                                        onChange={(e) => setEditValues({ ...editValues, dialogue: e.target.value || null })}
                                        placeholder="对白..."
                                    />
                                    <input
                                        className="w-full text-xs px-2 py-1 rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/50"
                                        value={editValues.narration || ""}
                                        onChange={(e) => setEditValues({ ...editValues, narration: e.target.value || null })}
                                        placeholder="(旁白)..."
                                    />
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* Read-only Display */
                        <>
                            {/* Time Range */}
                            <div className="flex items-center gap-1.5 text-[9px] text-muted-foreground/70">
                                <span className="font-mono">{phase.startTime.toFixed(1)}s</span>
                                <span>→</span>
                                <span className="font-mono">{phase.endTime.toFixed(1)}s</span>
                                <span className="text-muted-foreground/50">({duration.toFixed(1)}s)</span>
                            </div>

                            {/* Content Sections */}
                            <div className="space-y-1.5">
                                {/* Scene */}
                                {phase.sceneDescription && (
                                    <div>
                                        <div className="flex items-center gap-1 text-[9px] font-medium text-muted-foreground/80 mb-0.5">
                                            <Maximize2 className="h-2.5 w-2.5" />
                                            <span>画面</span>
                                        </div>
                                        <p className="text-[9px] text-foreground/80 leading-relaxed pl-4">
                                            {phase.sceneDescription}
                                        </p>
                                    </div>
                                )}

                                {/* Action */}
                                {phase.action && (
                                    <div>
                                        <div className="flex items-center gap-1 text-[9px] font-medium text-muted-foreground/80 mb-0.5">
                                            <Clapperboard className="h-2.5 w-2.5" />
                                            <span>动作</span>
                                        </div>
                                        <p className="text-[9px] text-foreground/80 leading-relaxed pl-4">
                                            {phase.action}
                                        </p>
                                    </div>
                                )}

                                {/* Camera */}
                                {phase.cameraInfo && (
                                    <div>
                                        <div className="flex items-center gap-1 text-[9px] font-medium text-muted-foreground/80 mb-0.5">
                                            <Camera className="h-2.5 w-2.5" />
                                            <span>运镜</span>
                                        </div>
                                        <div className="pl-4">
                                            <span className="inline-block px-1.5 py-0.5 bg-muted/30 rounded border border-border/40 text-[9px] text-foreground/70">
                                                {phase.cameraInfo}
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* Dialogue */}
                                {(phase.dialogue || phase.narration) && (
                                    <div>
                                        <div className="flex items-center gap-1 text-[9px] font-medium text-muted-foreground/80 mb-0.5">
                                            <Mic className="h-2.5 w-2.5" />
                                            <span>台词</span>
                                        </div>
                                        <div className="pl-4 space-y-0.5">
                                            {phase.dialogue && (
                                                <p className="text-[9px] italic text-foreground/70">
                                                    &ldquo;{phase.dialogue}&rdquo;
                                                </p>
                                            )}
                                            {phase.narration && (
                                                <p className="text-[9px] italic text-muted-foreground/60">
                                                    (旁白) {phase.narration}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
