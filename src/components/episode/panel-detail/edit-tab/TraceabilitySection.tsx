"use client";

import { Textarea, Input, CompactSelect } from "@/components/ui";
import type { Panel, SeriesItem, EpisodeItem } from "@/types/episode";

// =============================================================================
// Utility Functions
// =============================================================================

interface EvidenceRef {
    id: string;
    content: string;
}

const parseEvidenceRefs = (raw?: string | null): EvidenceRef[] => {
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
                // Try to extract "E1: content" format
                const match = str.match(/^(E\d+):\s*(.+)$/);
                return match
                    ? { id: match[1], content: match[2].trim() }
                    : { id: `E${idx + 1}`, content: str };
            }).filter((ref): ref is EvidenceRef => ref !== null);
        }
    } catch {
        // Fallback: treat as newline-separated text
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
};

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
    seriesItems?: SeriesItem[];
    episodeItems?: EpisodeItem[];
}

export function TraceabilitySection({
    panel,
    onPanelChange,
    seriesItems = [],
    episodeItems = [],
}: TraceabilitySectionProps) {


    const promptConstraintsRaw = parseConstraints<PromptConstraints>(panel.promptConstraints);
    const promptConstraints: PromptConstraints = {
        positive: Array.isArray(promptConstraintsRaw.positive) ? promptConstraintsRaw.positive : [],
        negative: Array.isArray(promptConstraintsRaw.negative) ? promptConstraintsRaw.negative : []
    };

    return (
        <div className="space-y-2.5">
            <div className="space-y-0.5">
                <label className="text-xs font-medium text-muted-foreground">
                    来源证据
                </label>
                <Textarea
                    value={parseEvidenceRefs(panel.evidenceRefs).map(ref => `${ref.id}: ${ref.content}`).join("\n")}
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
                        onPanelChange("evidenceRefs", items.length ? JSON.stringify(items) : "");
                    }}
                    placeholder="格式：E1: 实际原文内容...（每行一条，自动解析编号）"
                    className="min-h-[70px] text-sm resize-none bg-muted/20 focus:bg-background transition-all border-none focus:ring-1 focus:ring-primary/20"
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

            <div className="space-y-0.5">
                <CompactSelect
                    label="关联物品"
                    value={panel.episodeItemId || panel.seriesItemId || ""}
                    options={[
                        { value: "", label: "无" },
                        ...episodeItems.map(item => ({
                            value: item.id,
                            label: item.name,
                            description: item.category ? `[${item.category}]` : undefined
                        })),
                        ...seriesItems.map(item => ({
                            value: item.id,
                            label: item.name,
                            description: item.category ? `[系列-${item.category}]` : "[系列]"
                        }))
                    ]}
                    onChange={(value) => {
                        if (value === "") {
                            onPanelChange("episodeItemId", "");
                            onPanelChange("seriesItemId", "");
                        } else if (episodeItems.find(i => i.id === value)) {
                            onPanelChange("episodeItemId", value);
                            onPanelChange("seriesItemId", "");
                        } else if (seriesItems.find(i => i.id === value)) {
                            onPanelChange("seriesItemId", value);
                            onPanelChange("episodeItemId", "");
                        }
                    }}
                />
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
    );
}
