
import React from "react";
import type { EpisodeItem, SeriesItem } from "@/types/episode";
import { Package, Image as ImageIcon } from "lucide-react";
import { ResourceDetailLayout } from "@/components/episode/resources/ResourceDetailLayout";
import { BaseItemInfo } from "@/components/shared/resource/item";

interface ItemDetailViewProps {
    item: EpisodeItem | SeriesItem;
    onImageClick?: (imageUrl: string, title: string) => void;
    onEdit?: () => void;
}

export function ItemDetailView({ item, onImageClick, onEdit }: ItemDetailViewProps) {
    const mainImage = item.imageUrl || item.thumbnailUrl;
    const isLinked = 'seriesItemId' in item && !!item.seriesItemId;

    return (
        <ResourceDetailLayout
            title={item.name}
            description={item.description}
            mainImage={mainImage}
            imageAlt={item.name}
            isLinked={isLinked}
            onImageClick={() => onImageClick?.(mainImage || "", item.name)}
            onEdit={onEdit}
            imageIcon={ImageIcon}
            emptyImageText="暂无道具参考图"
        >
            {/* Category Badge */}
            {item.category && (
                <div className="flex items-center gap-1.5 p-2 rounded-md bg-muted/10 border border-border/30 w-fit">
                    <Package className="w-3 h-3 text-muted-foreground" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">类别</span>
                    <span className="text-xs font-medium text-foreground/90">{item.category}</span>
                </div>
            )}

            {/* Use shared item info component */}
            <BaseItemInfo
                item={item}
                mode="full"
            />
        </ResourceDetailLayout>
    );
}
