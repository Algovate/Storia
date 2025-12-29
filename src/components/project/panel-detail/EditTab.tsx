"use client";

import { Textarea, Badge } from "@/components/ui";
import { Camera, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/constants";
import { RHYTHM_TAGS } from "@/lib/rhythmConfig";
import { CAMERA_ANGLES } from "@/lib/cameraConfig";
import type { Panel } from "@/types/project";

interface EditTabProps {
    panel: Panel;
    onPanelChange: (field: string, value: string) => void;
}

export function EditTab({
    panel,
    onPanelChange,
}: EditTabProps) {
    return (
        <div className="space-y-3 pb-12">
            {/* Action description - Highlighted as primary input */}
            <div className="space-y-1.5">
                <label className="text-xs font-semibold flex items-center gap-1.5 text-foreground">
                    <Camera className="h-3.5 w-3.5 text-primary" />
                    动作描述
                </label>
                <Textarea
                    value={panel.action || ""}
                    onChange={(e) => onPanelChange("action", e.target.value)}
                    placeholder="描述画面内容，例如：一个男人站在雨中，神情忧郁..."
                    className="min-h-[56px] text-sm resize-none bg-background border-input focus:ring-1 focus:ring-primary/20 transition-all shadow-sm"
                />
            </div>

            {/* Visual Properties Group */}
            <div className="space-y-2.5 pt-1">
                <div className="flex items-center gap-2 mb-0.5">
                    <div className="h-px bg-border flex-1" />
                    <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">画面参数</span>
                    <div className="h-px bg-border flex-1" />
                </div>

                {/* Camera Type */}
                <div>
                    <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
                        景别
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                        {CAMERA_TYPES.map((type) => (
                            <button
                                key={type.value}
                                onClick={() => onPanelChange("cameraType", type.value)}
                                className={cn(
                                    "py-1 px-2 rounded-md text-xs font-medium transition-all border",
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
                    <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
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
                                        "flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium transition-all border",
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
                    <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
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
                                        "flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium transition-all border",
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
                    <label className="text-[11px] font-medium text-muted-foreground mb-1 block">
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
                                        "flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium transition-all border",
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
            <div className="space-y-2.5 pt-1">
                <div className="flex items-center gap-2 mb-0.5">
                    <div className="h-px bg-border flex-1" />
                    <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">叙事内容</span>
                    <div className="h-px bg-border flex-1" />
                </div>

                {/* Dialogue */}
                <div className="space-y-0.5">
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
                        className="min-h-[44px] text-sm resize-none bg-muted/20 focus:bg-background transition-all border-none focus:ring-1 focus:ring-primary/20"
                    />
                </div>

                {/* Narration */}
                <div className="space-y-0.5">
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
                        className="min-h-[44px] text-sm resize-none bg-muted/20 focus:bg-background transition-all border-none focus:ring-1 focus:ring-primary/20"
                    />
                </div>
            </div>
            {/* Save Button is in PanelDetailTabs.tsx */}
        </div>
    );
}
