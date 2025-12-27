"use client";

import { Button, Textarea, ConfirmDialog } from "@/components/ui";
import { Camera, MessageCircle, Loader2, Save, RotateCcw, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/constants";
import { RHYTHM_TAGS } from "@/lib/rhythmConfig";
import { CAMERA_ANGLES } from "@/lib/cameraConfig";
import type { Panel } from "@/types/project";
import { useState } from "react";

interface EditTabProps {
    panel: Panel;
    onPanelChange: (field: string, value: string) => void;
    onSavePanel: () => Promise<void>;
    hasUnsavedChanges: boolean;
    isSaving: boolean;
    onRegenerate: () => void;
    isRegenerating: boolean;
    onDelete?: () => Promise<void>;
    isDeleting?: boolean;
    hasImage: boolean;
}

export function EditTab({
    panel,
    onPanelChange,
    onSavePanel,
    hasUnsavedChanges,
    isSaving,
    onRegenerate,
    isRegenerating,
    onDelete,
    isDeleting = false,
    hasImage,
}: EditTabProps) {
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);

    return (
        <div className="space-y-4">
            {/* Action description - compact */}
            <div>
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1.5">
                    <Camera className="h-3 w-3" />
                    动作描述
                </label>
                <Textarea
                    value={panel.action || ""}
                    onChange={(e) => onPanelChange("action", e.target.value)}
                    placeholder="描述画面内容..."
                    className="min-h-[60px] text-sm resize-none bg-muted/30 focus:bg-background transition-colors"
                />
            </div>

            {/* Camera Type - Visual Button Grid */}
            <div>
                <label className="text-xs font-medium text-muted-foreground mb-2 block">
                    景别
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                    {CAMERA_TYPES.map((type) => (
                        <button
                            key={type.value}
                            onClick={() => onPanelChange("cameraType", type.value)}
                            className={cn(
                                "py-2 px-2 rounded-lg text-xs font-medium transition-all border",
                                panel.cameraType === type.value
                                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                    : "bg-muted/30 hover:bg-muted border-transparent hover:border-muted-foreground/20"
                            )}
                        >
                            {type.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Camera Angle - PRD 6.2 机位角度 */}
            <div>
                <label className="text-xs font-medium text-muted-foreground mb-2 block">
                    机位角度
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {CAMERA_ANGLES.map((angle) => {
                        const isSelected = panel.cameraAngle === angle.value;
                        return (
                            <button
                                key={angle.value}
                                onClick={() => onPanelChange("cameraAngle", angle.value)}
                                className={cn(
                                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-all",
                                    isSelected
                                        ? "bg-primary text-primary-foreground shadow-sm"
                                        : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground"
                                )}
                                title={angle.description}
                            >
                                <span>{angle.icon}</span>
                                {angle.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Emotion - Colorful Tag Selector */}
            <div>
                <label className="text-xs font-medium text-muted-foreground mb-2 block">
                    情感表达
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {EMOTIONS.map((emotion, idx) => {
                        const colors = [
                            "bg-red-500", "bg-orange-500", "bg-yellow-500",
                            "bg-green-500", "bg-blue-500", "bg-purple-500",
                            "bg-pink-500", "bg-slate-500"
                        ];
                        const color = colors[idx % colors.length];
                        const isSelected = panel.emotion === emotion.value;
                        return (
                            <button
                                key={emotion.value}
                                onClick={() => onPanelChange("emotion", emotion.value)}
                                className={cn(
                                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-all",
                                    isSelected
                                        ? `${color} text-white shadow-sm`
                                        : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground"
                                )}
                            >
                                <span className={cn(
                                    "h-2 w-2 rounded-full",
                                    isSelected ? "bg-white/50" : color
                                )} />
                                {emotion.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Rhythm Tag - PRD 6.2 */}
            <div>
                <label className="text-xs font-medium text-muted-foreground mb-2 block">
                    节奏标签
                </label>
                <div className="flex flex-wrap gap-1.5">
                    {RHYTHM_TAGS.map((rhythm) => {
                        const isSelected = panel.rhythmTag === rhythm.value;
                        return (
                            <button
                                key={rhythm.value}
                                onClick={() => onPanelChange("rhythmTag", rhythm.value)}
                                className={cn(
                                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-all",
                                    isSelected
                                        ? "bg-primary text-primary-foreground shadow-sm"
                                        : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground"
                                )}
                                title={rhythm.description}
                            >
                                <span>{rhythm.icon}</span>
                                {rhythm.label}
                                <span className="text-[10px] opacity-70">{rhythm.defaultDuration}s</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Dialogue */}
            <div>
                <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                        <MessageCircle className="h-3 w-3" />
                        对话
                    </label>
                    {(panel.dialogue?.length || 0) > 0 && (
                        <span className="text-[10px] text-muted-foreground">
                            {panel.dialogue?.length || 0} 字
                        </span>
                    )}
                </div>
                <Textarea
                    value={panel.dialogue || ""}
                    onChange={(e) => onPanelChange("dialogue", e.target.value)}
                    placeholder="添加角色对话..."
                    className="min-h-[50px] text-sm resize-none bg-muted/30 focus:bg-background transition-colors"
                />
            </div>

            {/* Narration */}
            <div>
                <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                        <MessageCircle className="h-3 w-3" />
                        旁白
                    </label>
                    {(panel.narration?.length || 0) > 0 && (
                        <span className="text-[10px] text-muted-foreground">
                            {panel.narration?.length || 0} 字
                        </span>
                    )}
                </div>
                <Textarea
                    value={panel.narration || ""}
                    onChange={(e) => onPanelChange("narration", e.target.value)}
                    placeholder="添加旁白/解说..."
                    className="min-h-[50px] text-sm resize-none bg-muted/30 focus:bg-background transition-colors"
                />
            </div>

            {/* Action Buttons - Fixed at bottom */}
            <div className="flex gap-2 pt-2 border-t">
                <Button
                    onClick={onRegenerate}
                    disabled={isRegenerating || !hasImage}
                    variant="outline"
                    size="sm"
                    className="flex-1"
                >
                    <span className="inline-flex items-center">
                        {isRegenerating ? (
                            <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                        ) : (
                            <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                        )}
                    </span>
                    重新生成
                </Button>
                {onDelete && (
                    <Button
                        onClick={() => setShowDeleteDialog(true)}
                        disabled={isDeleting}
                        variant="outline"
                        size="sm"
                        className="text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300"
                    >
                        <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                )}
            </div>

            {/* Save indicator - only show when has changes */}
            {hasUnsavedChanges && (
                <Button
                    onClick={onSavePanel}
                    disabled={isSaving}
                    size="sm"
                    className="w-full bg-green-600 hover:bg-green-700 text-white"
                >
                    <span className="inline-flex items-center">
                        {isSaving ? (
                            <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                        ) : (
                            <Save className="h-3.5 w-3.5 mr-1.5" />
                        )}
                    </span>
                    保存更改
                </Button>
            )}

            {/* Delete confirmation dialog */}
            {onDelete && (
                <ConfirmDialog
                    open={showDeleteDialog}
                    onClose={() => setShowDeleteDialog(false)}
                    onConfirm={async () => {
                        await onDelete();
                        setShowDeleteDialog(false);
                    }}
                    title="删除分镜"
                    message={`确定要删除分镜 #${panel.order} 吗？此操作无法撤销。`}
                    confirmText="删除"
                    cancelText="取消"
                    variant="destructive"
                    isLoading={isDeleting}
                />
            )}
        </div>
    );
}
