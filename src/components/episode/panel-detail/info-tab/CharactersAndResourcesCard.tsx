"use client";

import { Input, CompactSelect } from "@/components/ui";
import type { Panel, SeriesItem, EpisodeItem } from "@/types/episode";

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

// =============================================================================
// Component
// =============================================================================

interface CharactersAndResourcesCardProps {
    panel: Panel;
    onPanelChange: (field: string, value: string) => void;
    seriesItems?: SeriesItem[];
    episodeItems?: EpisodeItem[];
}

export function CharactersAndResourcesCard({
    panel,
    onPanelChange,
    seriesItems = [],
    episodeItems = [],
}: CharactersAndResourcesCardProps) {
    return (
        <div className="space-y-2.5">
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
        </div>
    );
}