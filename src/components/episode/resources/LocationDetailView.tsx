
import React from "react";
import type { EpisodeLocation, SeriesLocation } from "@/types/episode";
import { MapPin, SunSnow, Image as ImageIcon } from "lucide-react";
import { ResourceDetailLayout } from "@/components/episode/resources/ResourceDetailLayout";
import { BaseLocationInfo } from "@/components/shared/resource/location";

interface LocationDetailViewProps {
    location: EpisodeLocation | SeriesLocation;
    onImageClick?: (imageUrl: string, title: string) => void;
    onEdit?: () => void;
}

export function LocationDetailView({ location, onImageClick, onEdit }: LocationDetailViewProps) {
    const mainImage = location.imageUrl || location.thumbnailUrl;
    const isLinked = 'seriesLocationId' in location && !!location.seriesLocationId;

    return (
        <ResourceDetailLayout
            title={location.name}
            description={location.description}
            mainImage={mainImage}
            imageAlt={location.name}
            isLinked={isLinked}
            onImageClick={() => onImageClick?.(mainImage || "", location.name)}
            onEdit={onEdit}
            imageIcon={ImageIcon}
            emptyImageText="暂无场景参考图"
        >
            {/* Basic Specs */}
            <div className="grid grid-cols-2 gap-2">
                {location.setting && (
                    <div className="flex flex-col gap-1 p-2 rounded-md bg-muted/10 border border-border/30">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <MapPin className="w-3 h-3" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">场景类型</span>
                        </div>
                        <span className="text-xs font-medium text-foreground/90">{location.setting}</span>
                    </div>
                )}

                {location.mood && (
                    <div className="flex flex-col gap-1 p-2 rounded-md bg-muted/10 border border-border/30">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <SunSnow className="w-3 h-3" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">氛围基调</span>
                        </div>
                        <span className="text-xs font-medium text-foreground/90">{location.mood}</span>
                    </div>
                )}
            </div>

            {/* Use shared location info component */}
            <BaseLocationInfo
                location={location}
                mode="full"
            />
        </ResourceDetailLayout>
    );
}
