import { useState } from "react";
import Image from "next/image";
import { Button, Badge } from "@/components/ui";
import {
    MapPin, Loader2, Check, Wand2, ChevronDown, ChevronUp,
    Edit2, Eye, Image as ImageIcon
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { EpisodeLocation } from "@/types/episode";

interface LocationCardProps {
    location: EpisodeLocation;
    isGenerating?: boolean;
    isExpanded: boolean;
    onGenerate?: () => void;
    onConfirm?: () => void;
    onImageClick?: () => void;
    onToggleExpand: () => void;
    onEdit?: () => void;
}

export function LocationCard({
    location,
    isGenerating = false,
    isExpanded,
    onGenerate,
    onConfirm,
    onImageClick,
    onToggleExpand,
    onEdit,
}: LocationCardProps) {
    const hasImage = !!location.imageUrl;
    const isConfirmed = location.isConfirmed || false;

    return (
        <div
            className={cn(
                "relative rounded-xl overflow-hidden border",
                "bg-card card-hover",
                isConfirmed && "ring-1 ring-green-500/50 border-green-500/50 bg-green-50/5 dark:bg-green-900/10",
                isExpanded && "ring-1 ring-primary/20",
                "group"
            )}
        >
            {/* Collapsed Header */}
            <div
                className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={onToggleExpand}
            >
                {/* Thumbnail */}
                <div className="relative h-14 w-14 rounded-full overflow-hidden shrink-0 border bg-muted/50 shadow-sm ring-2 ring-background group-hover:scale-105 transition-transform duration-300">
                    {location.thumbnailUrl || location.imageUrl ? (
                        <Image
                            src={location.thumbnailUrl || location.imageUrl!}
                            alt={location.name}
                            fill
                            className="object-cover"
                            sizes="56px"
                        />
                    ) : (
                        <div className="absolute inset-0 flex items-center justify-center bg-muted/30">
                            {isGenerating ? (
                                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                            ) : (
                                <MapPin className="h-6 w-6 text-muted-foreground/20" />
                            )}
                        </div>
                    )}
                    {/* Status indicator */}
                    {isConfirmed && (
                        <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-green-500 flex items-center justify-center border-[1.5px] border-white dark:border-zinc-900 shadow-sm">
                            <Check className="h-2.5 w-2.5 text-white" />
                        </div>
                    )}
                    {hasImage && !isConfirmed && (
                        <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-amber-400 flex items-center justify-center border-[1.5px] border-white dark:border-zinc-900 animate-pulse shadow-sm" />
                    )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
                    <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm truncate text-foreground/90">{location.name}</h4>
                    </div>
                    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                        {location.setting && (
                            <span className="line-clamp-1 opacity-70 text-[11px]">
                                {location.setting}
                            </span>
                        )}
                        {location.description && (
                            <span className="line-clamp-2 opacity-70 text-[11px] leading-snug">
                                {location.description}
                            </span>
                        )}
                    </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    {onGenerate && (
                        <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 rounded-full hover:bg-muted"
                            onClick={(e) => {
                                e.stopPropagation();
                                onGenerate();
                            }}
                            disabled={isGenerating}
                            title={hasImage ? "重新生成" : "生成图片"}
                        >
                            {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                        </Button>
                    )}
                    {hasImage && onConfirm && (
                        <Button
                            size="icon"
                            variant="ghost"
                            className={`h-8 w-8 rounded-full ${isConfirmed
                                ? 'bg-green-100 dark:bg-green-900/30 text-green-600'
                                : 'hover:bg-green-100 text-green-600'
                                }`}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (!isConfirmed) {
                                    onConfirm();
                                }
                            }}
                            disabled={isConfirmed}
                            title={isConfirmed ? "已确认" : "确认图片"}
                        >
                            <Check className="h-4 w-4" />
                        </Button>
                    )}
                    <div className="w-px h-4 bg-border/50 mx-1"></div>
                    {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                </div>
            </div>

            {/* Expanded Content */}
            {isExpanded && (
                <div className="border-t p-4 space-y-4 animate-in slide-in-from-top-2 duration-300 bg-muted/10">
                    {/* Full Reference Image (Large) */}
                    {location.imageUrl && (
                        <div
                            className="relative w-full aspect-video rounded-xl overflow-hidden bg-muted cursor-zoom-in group/image shadow-sm ring-1 ring-border/50"
                            onClick={onImageClick}
                        >
                            <Image
                                src={location.imageUrl}
                                alt={location.name}
                                fill
                                className="object-cover group-hover/image:scale-105 transition-transform duration-700"
                                sizes="(max-width: 360px) 100vw, 360px"
                            />
                            <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover/image:bg-black/20 transition-all duration-300">
                                <Eye className="h-8 w-8 text-white/0 group-hover/image:text-white/100 scale-90 group-hover/image:scale-100 transition-all duration-300 drop-shadow-md" />
                            </div>

                            {/* Floating Status */}
                            {isConfirmed && (
                                <div className="absolute top-3 right-3 bg-green-500/90 backdrop-blur-sm text-white text-[10px] px-2.5 py-1 rounded-full font-bold shadow-sm flex items-center gap-1.5 border border-white/20">
                                    <Check className="h-3 w-3" /> 已确认
                                </div>
                            )}
                        </div>
                    )}

                    {/* Location Info */}
                    <div className="space-y-3">
                        {/* Description */}
                        {location.description && (
                            <div>
                                <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">描述</div>
                                <p className="text-sm text-foreground/90 leading-relaxed">{location.description}</p>
                            </div>
                        )}

                        {/* Setting & Mood */}
                        <div className="flex gap-2 flex-wrap">
                            {location.setting && (
                                <Badge variant="secondary" className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/30">
                                    场景: {location.setting}
                                </Badge>
                            )}
                            {location.mood && (
                                <Badge variant="secondary" className="text-xs bg-indigo-500/10 text-indigo-600 border-indigo-500/30">
                                    氛围: {location.mood}
                                </Badge>
                            )}
                        </div>

                        {/* Edit Button */}
                        {onEdit && (
                            <Button
                                size="sm"
                                variant="outline"
                                className="w-full h-9 text-xs font-medium border-dashed hover:border-solid hover:bg-muted/50 transition-all"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onEdit();
                                }}
                            >
                                <Edit2 className="h-3.5 w-3.5 mr-2 opacity-50" />
                                编辑地点资料
                            </Button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
