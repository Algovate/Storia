"use client";

import { useRef, useState } from "react";
import {
    Calendar,
    Link as LinkIcon,
    ChevronDown,
    ChevronRight,
    Users,
} from "lucide-react";

import { Card, CardContent } from "@/components/ui";

import type { Panel, SeriesItem, EpisodeItem, Character } from "@/types/episode";
import { TraceabilitySection } from "./sections/TraceabilitySection";
import { ContextSummaryCard } from "./info-tab/ContextSummaryCard";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(date: Date | string | undefined | null): string {
    if (!date) return "-";
    return new Date(date).toLocaleString("zh-CN");
}

// ---------------------------------------------------------------------------
// Collapsible Component
// ---------------------------------------------------------------------------

interface CollapsibleCardProps {
    title: React.ReactNode;
    children: React.ReactNode;
    defaultOpen?: boolean;
    icon?: React.ReactNode;
}

function CollapsibleCard({ title, children, defaultOpen = false, icon }: CollapsibleCardProps) {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    return (
        <Card className="border shadow-sm">
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors text-left"
            >
                <div className="flex items-center gap-1.5 overflow-hidden">
                    {icon && <span className="text-muted-foreground shrink-0">{icon}</span>}
                    <span className="text-xs font-medium text-muted-foreground truncate">{title}</span>
                </div>
                {isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                )}
            </button>
            {isOpen && (
                <div className="border-t">
                    <CardContent className="p-3">
                        {children}
                    </CardContent>
                </div>
            )}
        </Card>
    );
}

// ---------------------------------------------------------------------------
// Sub-components as Collapsible Cards
// ---------------------------------------------------------------------------


function MetadataCard({ panel }: { panel: Panel }) {
    return (
        <CollapsibleCard
            title="元数据"
            icon={<Calendar className="h-3.5 w-3.5" />}
        >
            <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                    <span className="text-muted-foreground">创建时间:</span>
                    <span>{formatDate(panel.createdAt)}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">更新时间:</span>
                    <span>{formatDate(panel.updatedAt)}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">分镜编号:</span>
                    <span className="font-mono">#{panel.order + 1}</span>
                </div>
            </div>
        </CollapsibleCard>
    );
}


// ...

interface InfoTabProps {
    panel: Panel;
    onPanelChange?: (field: string, value: string) => void;
    seriesItems?: SeriesItem[];
    episodeItems?: EpisodeItem[];
    characters?: Character[];
}

// ...

export function InfoTab(props: InfoTabProps) {
    const { panel, onPanelChange, seriesItems = [], episodeItems = [], characters = [] } = props;

    // Handler for updating panel items
    const handleItemsChange = async (itemIds: string[]) => {
        try {
            const response = await fetch(
                `/api/episodes/${panel.episodeId}/panels/${panel.id}/items`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ itemIds })
                }
            );

            if (!response.ok) {
                throw new Error('Failed to update items');
            }

            // Reload page to reflect changes
            window.location.reload();
        } catch (error) {
            console.error('Error updating items:', error);
            // TODO: Show error toast notification
        }
    };

    return (
        <div className="space-y-2.5">
            <ContextSummaryCard
                panel={panel}
                characters={characters || []}
                seriesItems={seriesItems}
                episodeItems={episodeItems}
                onPanelChange={onPanelChange}
                onItemsChange={onPanelChange ? handleItemsChange : undefined}
            />


            {onPanelChange && (
                <CollapsibleCard
                    title="来源与约束 (Traceability)"
                    icon={<LinkIcon className="h-3.5 w-3.5" />}
                    defaultOpen={true}
                >
                    <div className="-m-3 pt-3">
                        <TraceabilitySection
                            panel={panel}
                            onPanelChange={onPanelChange}
                        />
                    </div>
                </CollapsibleCard>
            )}

            <MetadataCard panel={panel} />
        </div>
    );
}
