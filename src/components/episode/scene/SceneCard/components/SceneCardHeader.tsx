import { Clapperboard, MapPin } from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import type { EpisodeLocation, Scene } from "@/types/episode";

export interface SceneResource extends Scene {
    order: number;
    name: string;
    setting?: string | null;
}

interface SceneCardHeaderProps {
    resource: SceneResource;
    panelCount: number;
    generatedPanels: number;
    shotCount?: number;
    locations: EpisodeLocation[];
    isExpanded: boolean;
    onInspectLocation?: (locationId: string) => void;
}

export function SceneCardHeader({
    resource,
    panelCount,
    generatedPanels,
    shotCount,
    locations,
    isExpanded,
    onInspectLocation
}: SceneCardHeaderProps) {
    return (
        <div className="flex flex-col gap-1.5 min-w-0">
            {/* Title Row */}
            <div className="flex items-center gap-2.5">
                <span className="font-mono text-[10px] text-muted-foreground dark:text-muted-foreground/90 w-5">
                    #{resource.order + 1}
                </span>
                <h4 className="font-semibold text-sm text-foreground truncate">
                    {resource.name}
                </h4>
                {/* Show shot count if available, else fall back to panel progress */}
                {(shotCount !== undefined ? shotCount > 0 : panelCount > 0) && (
                    <Badge variant="secondary" className="h-4 px-1.5 rounded-sm text-[9px] font-normal bg-primary/5 dark:bg-primary/15 text-primary dark:text-primary/90 border-primary/20 dark:border-primary/40">
                        <Clapperboard className="h-2.5 w-2.5 mr-1 opacity-70 dark:opacity-90" />
                        {shotCount !== undefined ? shotCount : `${generatedPanels}/${panelCount}`}
                    </Badge>
                )}
            </div>

            {/* Meta Row - Only show if has content and distinct from title */}
            <div className="flex flex-wrap items-center gap-2 text-[10px]">
                {resource.mood && (
                    <div className="flex items-center text-muted-foreground dark:text-muted-foreground/90">
                        <span className="opacity-70 dark:opacity-90 mr-1">氛围:</span>
                        <span className="dark:text-foreground/80">{resource.mood}</span>
                    </div>
                )}
                {/* Location in header with thumbnail and status */}
                {resource.episodeLocationId && locations.length > 0 && (() => {
                    const location = locations.find(l => l.id === resource.episodeLocationId);
                    if (location) {
                        const hasImage = !!location.imageUrl;
                        const isConfirmed = location.isConfirmed ?? false;
                        const statusText = isConfirmed ? "已确认" : hasImage ? "有图片" : "无图片";

                        return (
                            <div
                                className="flex items-center gap-1.5 text-muted-foreground dark:text-muted-foreground/90 cursor-pointer hover:text-foreground dark:hover:text-foreground transition-colors group/location"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (onInspectLocation) {
                                        onInspectLocation(location.id);
                                    }
                                }}
                                title={`${location.name} - ${statusText}`}
                            >
                                {/* Location thumbnail */}
                                <div className="relative h-4 w-4 rounded overflow-hidden border border-border/30 dark:border-border/50 group-hover/location:border-primary/40 dark:group-hover/location:border-primary/60 transition-colors shrink-0">
                                    {hasImage ? (
                                        <Image
                                            src={location.imageUrl!}
                                            alt={location.name}
                                            fill
                                            className="object-cover"
                                            sizes="16px"
                                        />
                                    ) : (
                                        <div className="absolute inset-0 flex items-center justify-center bg-muted/30 dark:bg-muted/50">
                                            <MapPin className="h-2 w-2 text-muted-foreground/40 dark:text-muted-foreground/70" />
                                        </div>
                                    )}
                                    {/* Status indicator */}
                                    <div className={cn(
                                        "absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full border border-background",
                                        isConfirmed ? "bg-green-500 dark:bg-green-400" : hasImage ? "bg-amber-500 dark:bg-amber-400" : "bg-red-500 dark:bg-red-400"
                                    )} />
                                </div>
                                <span className="text-[10px] dark:text-foreground/80">{location.name}</span>
                            </div>
                        );
                    }
                    return null;
                })()}
            </div>

            {/* Description Preview (Collapsed only) */}
            {!isExpanded && resource.description && !resource.description.startsWith("From scene setting") && resource.description !== resource.name && (
                <p className="text-xs text-muted-foreground/80 dark:text-foreground/70 line-clamp-1 mt-0.5 font-light">
                    {resource.description}
                </p>
            )}
        </div>
    );
}
