import { MapPin } from "lucide-react";
import { ResourceCard } from "./ResourceCard";
import type { EpisodeLocation } from "@/types/episode";
import { Badge } from "@/components/ui";

interface LocationCardProps {
    location: EpisodeLocation;
    isGenerating?: boolean;
    isExpanded: boolean;
    onGenerate?: () => void;
    onConfirm?: () => void;
    onImageClick?: () => void;
    onToggleExpand: () => void;
    onEdit?: () => void;
    episodeId?: string;
}

export function LocationCard(props: LocationCardProps) {
    const { location, episodeId, ...restProps } = props;

    return (
        <ResourceCard
            resource={location}
            icon={MapPin}
            episodeId={episodeId}
            usageApiPath={episodeId ? `/api/episodes/${episodeId}/locations/${location.id}/usage` : undefined}
            editButtonLabel="编辑地点资料"
            {...restProps}
            renderHeader={(resource) => (
                <>
                    <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm truncate text-foreground/90">{resource.name}</h4>
                    </div>
                    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                        {resource.setting && (
                            <span className="line-clamp-1 opacity-70 text-[11px]">
                                {resource.setting}
                            </span>
                        )}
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
                    {resource.setting && (
                        <Badge variant="secondary" className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/30">
                            场景: {resource.setting}
                        </Badge>
                    )}
                    {resource.mood && (
                        <Badge variant="secondary" className="text-xs bg-indigo-500/10 text-indigo-600 border-indigo-500/30">
                            氛围: {resource.mood}
                        </Badge>
                    )}
                </>
            )}
        />
    );
}
