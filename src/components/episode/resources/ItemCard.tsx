import { Package, Badge } from "lucide-react";
import { ResourceCard } from "./ResourceCard";
import type { EpisodeItem } from "@/types/episode";
import { getItemCategoryLabel } from "@/lib/infra/utils/itemCategories";
import { Badge as BadgeComponent } from "@/components/ui";

interface ItemCardProps {
    item: EpisodeItem;
    isGenerating?: boolean;
    isExpanded: boolean;
    onGenerate?: () => void;
    onDryRun?: () => void;
    onConfirm?: () => void;
    onImageClick?: () => void;
    onToggleExpand: () => void;
    onEdit?: () => void;
    episodeId?: string;
}

export function ItemCard(props: ItemCardProps) {
    const { item, episodeId, ...restProps } = props;

    return (
        <ResourceCard
            resource={item}
            icon={Package}
            episodeId={episodeId}
            usageApiPath={episodeId ? `/api/episodes/${episodeId}/items/${item.id}/usage` : undefined}
            editButtonLabel="编辑物品资料"
            resourceType="item"
            showHistoryButton={true}
            onUpload={async (file) => {
                if (!episodeId) return;
                const formData = new FormData();
                formData.append("file", file);

                try {
                    const res = await fetch(`/api/episodes/${episodeId}/items/${item.id}/image`, {
                        method: "POST",
                        body: formData,
                    });
                    if (!res.ok) throw new Error("Upload failed");
                    // See note in LocationCard about UI refresh.
                } catch (error) {
                    console.error("Upload failed:", error);
                }
            }}
            {...restProps}
            renderHeader={(resource) => (
                <>
                    <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm truncate text-foreground/90">{resource.name}</h4>
                        {resource.category && (
                            <BadgeComponent variant="secondary" className="h-4 px-1.5 text-[9px] uppercase font-bold tracking-wider">
                                {getItemCategoryLabel(resource.category)}
                            </BadgeComponent>
                        )}
                    </div>
                    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                        {resource.description && (
                            <span className="line-clamp-2 opacity-70 text-[11px] leading-snug">
                                {resource.description}
                            </span>
                        )}
                    </div>
                </>
            )}
            renderDetails={(resource) => (
                <>
                    {resource.description && (
                        <div>
                            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">描述</div>
                            <p className="text-sm text-foreground/90 leading-relaxed">{resource.description}</p>
                        </div>
                    )}
                </>
            )}
            renderBadges={(resource) => (
                <>
                    {resource.category && (
                        <BadgeComponent variant="secondary" className="text-xs bg-amber-500/10 text-amber-600 border-amber-500/30">
                            类别: {getItemCategoryLabel(resource.category)}
                        </BadgeComponent>
                    )}
                </>
            )}
        />
    );
}
