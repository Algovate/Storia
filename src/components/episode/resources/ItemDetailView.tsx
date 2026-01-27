
import React from "react";
import type { EpisodeItem, SeriesItem } from "@/types/episode";
import { Package, Tag, ArrowRight, Image as ImageIcon } from "lucide-react";
import { ResourceDetailLayout } from "@/components/episode/resources/ResourceDetailLayout";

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
            imageIcon={Package}
            emptyImageText="暂无物品图片"
        >
            {/* 2.2 Category & Link (Compact Grid) */}
            <div className="grid grid-cols-2 gap-2">
                {item.category && (
                    <div className="flex flex-col gap-1 p-2 rounded-md bg-muted/10 border border-border/30">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Tag className="w-3 h-3" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">物品分类</span>
                        </div>
                        <span className="text-xs font-medium text-foreground/90">{item.category}</span>
                    </div>
                )}

                {isLinked && (
                    <div className="flex flex-col gap-1 p-2 rounded-md bg-muted/10 border border-border/30">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <ArrowRight className="w-3 h-3" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">关联状态</span>
                        </div>
                        <span className="text-[10px] font-medium text-foreground/90 flex items-center gap-1">
                            已关联系列库
                        </span>
                    </div>
                )}
            </div>
        </ResourceDetailLayout>
    );
}
