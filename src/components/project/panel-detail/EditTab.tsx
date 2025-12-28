"use client";

import { Button, Textarea, ConfirmDialog, Badge } from "@/components/ui";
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
        <div className="space-y-6 pb-20">
            {/* Action description - Highlighted as primary input */}
            <div className="space-y-2">
                <label className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <Camera className="h-4 w-4 text-primary" />
                    动作描述
                </label>
                <Textarea
                    value={panel.action || ""}
                    onChange={(e) => onPanelChange("action", e.target.value)}
                    placeholder="描述画面内容，例如：一个男人站在雨中，神情忧郁..."
                    className="min-h-[80px] text-sm resize-none bg-background border-input focus:ring-1 focus:ring-primary/20 transition-all shadow-sm"
                />
            </div>

            {/* Visual Properties Group */}
            <div className="space-y-4 pt-2">
                <div className="flex items-center gap-2 mb-2">
                    <div className="h-px bg-border flex-1" />
                    <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">画面参数</span>
                    <div className="h-px bg-border flex-1" />
                </div>

                {/* Camera Type */}
                <div>
                    <label className="text-xs font-medium text-muted-foreground mb-2 block">
                        景别
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                        {CAMERA_TYPES.map((type) => (
                            <button
                                key={type.value}
                                onClick={() => onPanelChange("cameraType", type.value)}
                                className={cn(
                                    "py-2 px-2 rounded-md text-xs font-medium transition-all border",
                                    panel.cameraType === type.value
                                        ? "bg-primary text-primary-foreground border-primary shadow-sm ring-1 ring-primary/20"
                                        : "bg-card hover:bg-accent border-transparent hover:border-input text-muted-foreground hover:text-foreground"
                                )}
                            >
                                {type.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Camera Angle */}
                <div>
                    <label className="text-xs font-medium text-muted-foreground mb-2 block">
                        机位角度
                    </label>
                    <div className="flex flex-wrap gap-2">
                        {CAMERA_ANGLES.map((angle) => {
                            const isSelected = panel.cameraAngle === angle.value;
                            return (
                                <button
                                    key={angle.value}
                                    onClick={() => onPanelChange("cameraAngle", angle.value)}
                                    className={cn(
                                        "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border",
                                        isSelected
                                            ? "bg-primary/10 border-primary/20 text-primary"
                                            : "bg-transparent border-transparent hover:bg-accent hover:text-foreground text-muted-foreground"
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

                {/* Emotion */}
                <div>
                    <label className="text-xs font-medium text-muted-foreground mb-2 block">
                        情感氛围
                    </label>
                    <div className="flex flex-wrap gap-2">
                        {EMOTIONS.map((emotion) => {
                            const isSelected = panel.emotion === emotion.value;
                            return (
                                <button
                                    key={emotion.value}
                                    onClick={() => onPanelChange("emotion", emotion.value)}
                                    className={cn(
                                        "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border",
                                        isSelected
                                            ? "bg-background border-primary/30 text-foreground shadow-sm ring-1 ring-primary/10"
                                            : "bg-muted/30 border-transparent hover:bg-muted text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    <span className={cn(
                                        "h-2 w-2 rounded-full",
                                        isSelected ? "bg-primary animate-pulse" : "bg-muted-foreground/30"
                                    )} />
                                    {emotion.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Rhythm Tag */}
                <div>
                    <label className="text-xs font-medium text-muted-foreground mb-2 block">
                        节奏标签
                    </label>
                    <div className="flex flex-wrap gap-2">
                        {RHYTHM_TAGS.map((rhythm) => {
                            const isSelected = panel.rhythmTag === rhythm.value;
                            return (
                                <button
                                    key={rhythm.value}
                                    onClick={() => onPanelChange("rhythmTag", rhythm.value)}
                                    className={cn(
                                        "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border",
                                        isSelected
                                            ? "bg-primary/10 border-primary/20 text-primary"
                                            : "bg-transparent border-transparent hover:bg-accent hover:text-foreground text-muted-foreground"
                                    )}
                                    title={rhythm.description}
                                >
                                    <span>{rhythm.icon}</span>
                                    {rhythm.label}
                                    <span className="text-[10px] opacity-70 ml-1">{rhythm.defaultDuration}s</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Narrative Group */}
            <div className="space-y-4 pt-2">
                <div className="flex items-center gap-2 mb-2">
                    <div className="h-px bg-border flex-1" />
                    <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">叙事内容</span>
                    <div className="h-px bg-border flex-1" />
                </div>

                {/* Dialogue */}
                <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                            <MessageCircle className="h-3.5 w-3.5" />
                            对话
                        </label>
                        {(panel.dialogue?.length || 0) > 0 && (
                            <Badge variant="outline" className="text-[10px] h-5 px-1.5 font-normal">
                                {panel.dialogue?.length || 0} 字
                            </Badge>
                        )}
                    </div>
                    <Textarea
                        value={panel.dialogue || ""}
                        onChange={(e) => onPanelChange("dialogue", e.target.value)}
                        placeholder="输入角色台词..."
                        className="min-h-[60px] text-sm resize-none bg-muted/20 focus:bg-background transition-all border-none focus:ring-1 focus:ring-primary/20"
                    />
                </div>

                {/* Narration */}
                <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                            <MessageCircle className="h-3.5 w-3.5 opacity-70" />
                            旁白
                        </label>
                        {(panel.narration?.length || 0) > 0 && (
                            <Badge variant="outline" className="text-[10px] h-5 px-1.5 font-normal">
                                {panel.narration?.length || 0} 字
                            </Badge>
                        )}
                    </div>
                    <Textarea
                        value={panel.narration || ""}
                        onChange={(e) => onPanelChange("narration", e.target.value)}
                        placeholder="输入旁白或画外音..."
                        className="min-h-[60px] text-sm resize-none bg-muted/20 focus:bg-background transition-all border-none focus:ring-1 focus:ring-primary/20"
                    />
                </div>
            </div>

            {/* Floating Action Bar */}
            <div className="absolute bottom-4 left-4 right-4 bg-background/80 backdrop-blur-md p-2 rounded-xl border shadow-lg flex items-center gap-2 z-10">
                <Button
                    onClick={onRegenerate}
                    disabled={isRegenerating || !hasImage}
                    variant="default"
                    size="sm"
                    className="flex-1 shadow-sm bg-primary hover:bg-primary/90 transition-all font-medium"
                >
                    {isRegenerating ? (
                        <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                    ) : (
                        <RotateCcw className="h-3.5 w-3.5 mr-2" />
                    )}
                    {isRegenerating ? "生成中..." : "重新生成画面"}
                </Button>

                {onDelete && (
                    <Button
                        onClick={() => setShowDeleteDialog(true)}
                        disabled={isDeleting}
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                        title="删除分镜"
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                )}
            </div>
            {/* Save Button (Conditional) - Floats above action bar */}
            {hasUnsavedChanges && (
                <div className="absolute bottom-16 left-4 right-4 animate-in slide-in-from-bottom-2 fade-in duration-300 pointer-events-none">
                    <Button
                        onClick={onSavePanel}
                        disabled={isSaving}
                        size="sm"
                        className="w-full shadow-lg bg-green-600 hover:bg-green-700 text-white pointer-events-auto rounded-xl"
                    >
                        {isSaving ? (
                            <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                        ) : (
                            <Save className="h-3.5 w-3.5 mr-2" />
                        )}
                        保存更改
                    </Button>
                </div>
            )}

            {/* Bottom spacer for floating bars */}
            <div className="h-12" />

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
