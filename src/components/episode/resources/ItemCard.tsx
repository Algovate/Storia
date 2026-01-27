
"use client";

import { useState } from "react";
import { Loader2, Package, Wand2, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { EpisodeItem } from "@/types/episode";
import { getItemCategoryLabel } from "@/lib/infra/utils/itemCategories";
import Image from "next/image";
import { cn } from "@/lib/infra/utils";

interface ItemCardProps {
    item: EpisodeItem;
    isGenerating?: boolean;
    isSelected?: boolean;
    onGenerate?: () => void;
    onConfirm?: () => void;
    onClick?: () => void;
    // Legacy props
    onToggleExpand?: () => void;
    isExpanded?: boolean;
    onDryRun?: () => void;
    onEdit?: () => void;
    onImageClick?: () => void;
    episodeId?: string;
}

export function ItemCard({
    item,
    isGenerating,
    isSelected = false,
    onGenerate,
    onConfirm,
    onClick,
    onDryRun,
}: ItemCardProps) {
    const [isHovered, setIsHovered] = useState(false);

    // Get display image
    const mainImage = item.imageUrl || item.thumbnailUrl;
    const hasImage = !!mainImage;

    const handleGenerate = (e: React.MouseEvent) => {
        e.stopPropagation();
        onGenerate?.();
    };

    const handleConfirm = (e: React.MouseEvent) => {
        e.stopPropagation();
        onConfirm?.();
    };

    return (
        <div
            className={cn(
                "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all",
                "bg-card hover:bg-accent/50",
                isSelected && "ring-2 ring-primary bg-accent/30",
                isHovered && !isSelected && "bg-accent/30"
            )}
            onClick={onClick}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onContextMenu={(e) => {
                if (onDryRun) {
                    e.preventDefault();
                    onDryRun?.();
                }
            }}
        >
            {/* Thumbnail */}
            <div className="w-14 h-14 rounded-md bg-muted flex items-center justify-center overflow-hidden flex-shrink-0 relative border border-border/50">
                {mainImage ? (
                    <Image
                        src={mainImage}
                        alt={item.name}
                        fill
                        className="object-cover"
                        sizes="56px"
                    />
                ) : (
                    <Package className="w-6 h-6 text-muted-foreground/50" />
                )}
                {/* Has image indicator (if confirmed) */}
                {item.isConfirmed && (
                    <div className="absolute bottom-0 right-0 w-4 h-4 bg-green-500 rounded-tl-md flex items-center justify-center">
                        <Check className="w-3 h-3 text-white" />
                    </div>
                )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                    <span className="font-medium text-sm truncate">{item.name}</span>
                    {item.category && (
                        <span className="px-1.5 py-0.5 text-[10px] font-medium bg-secondary text-secondary-foreground rounded">
                            {getItemCategoryLabel(item.category)}
                        </span>
                    )}
                </div>
                <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {item.description || "暂无描述"}
                </p>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1 flex-shrink-0">

                {/* Generate */}
                {onGenerate && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 hover:bg-muted"
                        onClick={handleGenerate}
                        disabled={isGenerating}
                        title={hasImage ? "重新生成 (右键预览)" : "AI 生成物品"}
                    >
                        {isGenerating ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                            <Wand2 className="w-3.5 h-3.5" />
                        )}
                    </Button>
                )}

                {/* Confirm */}
                {hasImage && onConfirm && !item.isConfirmed && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-green-600 hover:text-green-700 hover:bg-green-100 dark:hover:bg-green-900/30"
                        onClick={handleConfirm}
                        title="确认图片"
                    >
                        <Check className="w-3.5 h-3.5" />
                    </Button>
                )}

            </div>
        </div>
    );
}
