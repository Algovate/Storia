"use client";

import { Textarea, Badge, Input } from "@/components/ui";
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

const parseListInput = (value: string): string[] => {
    return value
        .split(/[\n,]/)
        .map((item) => item.trim())
        .filter(Boolean);
};

const serializeStringArray = (value: string): string => {
    const items = parseListInput(value);
    return items.length ? JSON.stringify(items) : "";
};

const parseJsonObject = <T,>(raw?: string | null): T | null => {
    if (!raw) return null;
    try {
        return JSON.parse(raw) as T;
    } catch {
        return null;
    }
};

type CharacterConstraints = {
    includeOnly?: string[];
    exclude?: string[];
};

type PromptConstraints = {
    positive?: string[];
    negative?: string[];
};

const serializeConstraints = (constraints: CharacterConstraints): string => {
    const includeOnly = (constraints.includeOnly || []).filter(Boolean);
    const exclude = (constraints.exclude || []).filter(Boolean);
    if (includeOnly.length === 0 && exclude.length === 0) {
        return "";
    }
    return JSON.stringify({ includeOnly, exclude });
};

const serializePromptConstraints = (constraints: PromptConstraints): string => {
    const positive = (constraints.positive || []).filter(Boolean);
    const negative = (constraints.negative || []).filter(Boolean);
    if (positive.length === 0 && negative.length === 0) {
        return "";
    }
    return JSON.stringify({ positive, negative });
};

export function EditTab({
    panel,
    onPanelChange,
}: EditTabProps) {
    const parseConstraints = <T,>(raw?: string | null, defaultVal?: T): T => {
        if (!raw) return defaultVal || ({} as T);
        try {
            const parsed = JSON.parse(raw);
            if (typeof parsed !== 'object' || parsed === null) return defaultVal || ({} as T);
            return parsed;
        } catch {
            return defaultVal || ({} as T);
        }
    };

    const characterConstraintsRaw = parseConstraints<CharacterConstraints>(panel.characterConstraints);
    const characterConstraints: CharacterConstraints = {
        includeOnly: Array.isArray(characterConstraintsRaw.includeOnly) ? characterConstraintsRaw.includeOnly : [],
        exclude: Array.isArray(characterConstraintsRaw.exclude) ? characterConstraintsRaw.exclude : []
    };

    const promptConstraintsRaw = parseConstraints<PromptConstraints>(panel.promptConstraints);
    const promptConstraints: PromptConstraints = {
        positive: Array.isArray(promptConstraintsRaw.positive) ? promptConstraintsRaw.positive : [],
        negative: Array.isArray(promptConstraintsRaw.negative) ? promptConstraintsRaw.negative : []
    };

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

            {/* Traceability & Constraints */}
            <div className="space-y-2.5 pt-1">
                <div className="flex items-center gap-2 mb-0.5">
                    <div className="h-px bg-border flex-1" />
                    <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">来源与约束</span>
                    <div className="h-px bg-border flex-1" />
                </div>

                <div className="space-y-0.5">
                    <label className="text-xs font-medium text-muted-foreground">
                        来源证据
                    </label>
                    <Textarea
                        value={parseStringArray(panel.evidenceRefs).join("\n")}
                        onChange={(e) => onPanelChange("evidenceRefs", serializeStringArray(e.target.value))}
                        placeholder="每行一条证据，例如：E12：原文片段..."
                        className="min-h-[70px] text-sm resize-none bg-muted/20 focus:bg-background transition-all border-none focus:ring-1 focus:ring-primary/20"
                    />
                </div>

                <div className="space-y-0.5">
                    <label className="text-xs font-medium text-muted-foreground">
                        来源说明
                    </label>
                    <Textarea
                        value={panel.evidenceNote || ""}
                        onChange={(e) => onPanelChange("evidenceNote", e.target.value)}
                        placeholder="说明为何该分镜来自此处..."
                        className="min-h-[60px] text-sm resize-none bg-muted/20 focus:bg-background transition-all border-none focus:ring-1 focus:ring-primary/20"
                    />
                </div>

                <div className="space-y-0.5">
                    <label className="text-xs font-medium text-muted-foreground">
                        分镜理由
                    </label>
                    <Textarea
                        value={panel.shotReason || ""}
                        onChange={(e) => onPanelChange("shotReason", e.target.value)}
                        placeholder="例如：推进情节、建立情绪、视觉化关键动作..."
                        className="min-h-[60px] text-sm resize-none bg-muted/20 focus:bg-background transition-all border-none focus:ring-1 focus:ring-primary/20"
                    />
                </div>

                <div className="space-y-0.5">
                    <label className="text-xs font-medium text-muted-foreground">
                        出镜角色（逗号分隔）
                    </label>
                    <Input
                        value={parseStringArray(panel.charactersOnScreen).join(", ")}
                        onChange={(e) => onPanelChange("charactersOnScreen", serializeStringArray(e.target.value))}
                        placeholder="角色A, 角色B"
                        className="h-8 text-sm"
                    />
                </div>

                <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                        <label className="text-xs font-medium text-muted-foreground">
                            允许角色（仅这些）
                        </label>
                        <Input
                            value={(characterConstraints.includeOnly || []).join(", ")}
                            onChange={(e) => {
                                const next: CharacterConstraints = {
                                    includeOnly: parseListInput(e.target.value),
                                    exclude: characterConstraints.exclude || [],
                                };
                                onPanelChange("characterConstraints", serializeConstraints(next));
                            }}
                            placeholder="角色A, 角色C"
                            className="h-8 text-sm"
                        />
                    </div>
                    <div className="space-y-0.5">
                        <label className="text-xs font-medium text-muted-foreground">
                            排除角色
                        </label>
                        <Input
                            value={(characterConstraints.exclude || []).join(", ")}
                            onChange={(e) => {
                                const next: CharacterConstraints = {
                                    includeOnly: characterConstraints.includeOnly || [],
                                    exclude: parseListInput(e.target.value),
                                };
                                onPanelChange("characterConstraints", serializeConstraints(next));
                            }}
                            placeholder="角色B"
                            className="h-8 text-sm"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                        <label className="text-xs font-medium text-muted-foreground">
                            提示词正向（逗号分隔）
                        </label>
                        <Input
                            value={(promptConstraints.positive || []).join(", ")}
                            onChange={(e) => {
                                const next: PromptConstraints = {
                                    positive: parseListInput(e.target.value),
                                    negative: promptConstraints.negative || [],
                                };
                                onPanelChange("promptConstraints", serializePromptConstraints(next));
                            }}
                            placeholder="夜街, 霓虹, 黑风衣"
                            className="h-8 text-sm"
                        />
                    </div>
                    <div className="space-y-0.5">
                        <label className="text-xs font-medium text-muted-foreground">
                            提示词负向（逗号分隔）
                        </label>
                        <Input
                            value={(promptConstraints.negative || []).join(", ")}
                            onChange={(e) => {
                                const next: PromptConstraints = {
                                    positive: promptConstraints.positive || [],
                                    negative: parseListInput(e.target.value),
                                };
                                onPanelChange("promptConstraints", serializePromptConstraints(next));
                            }}
                            placeholder="人群, 儿童"
                            className="h-8 text-sm"
                        />
                    </div>
                </div>
            </div>
            {/* Save Button is in PanelDetailTabs.tsx */}
        </div>
    );
}
