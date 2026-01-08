"use client";

import { useState } from "react";
import { Textarea, Input } from "@/components/ui";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { Panel } from "@/types/episode";

// =============================================================================
// Utility Functions
// =============================================================================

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

type CharacterConstraints = {
    includeOnly?: string[];
    exclude?: string[];
};

type PromptConstraints = {
    positive?: string[];
    negative?: string[];
};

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

// =============================================================================
// Component
// =============================================================================

interface TraceabilitySectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: string) => void;
}

export function TraceabilitySection({
    panel,
    onPanelChange,
}: TraceabilitySectionProps) {
    const [isExpanded, setIsExpanded] = useState(false);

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
        <div className="space-y-2.5 pt-1">
            {/* Collapsible Header */}
            <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                className="flex items-center gap-2 w-full group hover:bg-muted/30 -mx-1 px-1 py-0.5 rounded transition-colors"
            >
                {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                )}
                <div className="h-px bg-border flex-1" />
                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                    来源与约束
                </span>
                <div className="h-px bg-border flex-1" />
            </button>

            {/* Collapsible Content */}
            {isExpanded && (
                <div className="space-y-2.5 animate-in fade-in-50 duration-200">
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
            )}
        </div>
    );
}
