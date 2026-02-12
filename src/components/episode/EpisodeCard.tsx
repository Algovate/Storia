"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { Episode } from "@/types/episode";
import type { RepresentationType } from "@/lib/style/profiles";
import { Badge, Card, CardHeader, CardTitle, CardDescription, CardFooter, RelativeTime } from "@/components/ui";
import { EpisodeStatusBadge } from "./EpisodeStatusBadge";
import { RepresentationTypeBadge } from "./ComicModeBadge";
import { DeleteEpisodeButton } from "./DeleteEpisodeButton";
import { BookOpen, Clock, Film, ImageIcon, Layers, Link2, Users } from "lucide-react";

interface EpisodeCardProps {
    episode: Episode;
    panelCount?: number;
    characterCount?: number;
    sceneCount?: number;
    isSelected?: boolean;
    onSelect?: (id: string, selected: boolean) => void;
    /** Set to true for above-the-fold episodes to optimize LCP */
    priority?: boolean;
}

export function EpisodeCard({
    episode,
    panelCount,
    characterCount,
    sceneCount,
    isSelected = false,
    onSelect,
    priority = false,
}: EpisodeCardProps) {
    const router = useRouter();

    const handleCardClick = (e: React.MouseEvent) => {
        if (onSelect && (e.target as HTMLElement).closest('.select-checkbox')) {
            // Already handled by checkbox change
            return;
        }
    };

    // Calculate progress based on content
    const progressValue = calculateProgress(panelCount, characterCount);

    return (
        <div className="h-full relative group">
            <div
                onClick={handleCardClick}
                className={isSelected ? "ring-2 ring-primary ring-offset-2 ring-offset-background rounded-2xl" : ""}
            >
                <Card
                    variant="interactive"
                    className="h-full overflow-hidden flex flex-col hover-lift rounded-2xl border border-border/50 bg-card/50 backdrop-blur-sm shadow-lg shadow-primary/5 hover:border-primary/30 transition-all duration-300 relative"
                >
                    <Link href={`/episodes/${episode.id}?redirect=true`} className="block h-full flex flex-col">
                        <EpisodeThumbnail
                            thumbnailUrl={episode.thumbnailUrl}
                            name={episode.name}
                            status={episode.status}
                            priority={priority}
                        />

                        <CardHeader className="p-4 pb-3 space-y-2 flex-1">
                            <EpisodeInfo name={episode.name} description={episode.description} />

                            <div className="mt-4 space-y-3">
                                <EpisodeBadges
                                    representationType={episode.representationType}
                                    series={episode.series}
                                    name={episode.name}
                                    episodeNumber={episode.episodeNumber}
                                />

                                <EpisodeStats
                                    panelCount={panelCount}
                                    characterCount={characterCount}
                                    sceneCount={sceneCount}
                                />
                            </div>

                            <ProgressBar value={progressValue} />
                        </CardHeader>
                    </Link>

                    <CardFooter className="p-4 pt-0 text-xs text-muted-foreground mt-auto pointer-events-none">
                        <div className="flex items-center justify-between w-full">
                            <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-secondary/50">
                                <Clock className="h-3 w-3" />
                                <RelativeTime date={episode.updatedAt} />
                            </div>
                        </div>
                    </CardFooter>

                    {/* Action Overlay - Positioned securely outside the Link */}
                    {onSelect ? (
                        <div className="absolute top-3 right-3 z-20">
                            <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                    e.stopPropagation();
                                    onSelect(episode.id, e.target.checked);
                                }}
                                onClick={(e) => e.stopPropagation()}
                                className="select-checkbox h-5 w-5 rounded border-2 border-primary/50 bg-background/80 backdrop-blur-sm cursor-pointer checked:bg-primary checked:border-primary"
                            />
                        </div>
                    ) : (
                        <div className="absolute top-3 right-3 z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                            <DeleteEpisodeButton
                                episodeId={episode.id}
                                episodeName={episode.name}
                                variant="destructive"
                                size="icon"
                                className="h-8 w-8 shadow-lg bg-destructive/90 backdrop-blur-sm text-white hover:bg-destructive rounded-full"
                                onDeleted={() => router.refresh()}
                            />
                        </div>
                    )}
                </Card>
            </div>
        </div>
    );
}

// --- Helper Functions ---

function calculateProgress(panelCount?: number, characterCount?: number): number {
    const hasContent = (panelCount || 0) > 0 || (characterCount || 0) > 0;
    if (!hasContent) return 0;
    return Math.min(100, ((panelCount || 0) * 5) + ((characterCount || 0) * 10));
}

// --- Sub-components ---

interface EpisodeThumbnailProps {
    thumbnailUrl?: string | null;
    name: string;
    status: string;
    priority?: boolean;
}

function EpisodeThumbnail({
    thumbnailUrl,
    name,
    status,
    priority = false,
}: EpisodeThumbnailProps) {
    return (
        <div className="aspect-video relative overflow-hidden">
            {thumbnailUrl ? (
                <>
                    <Image
                        src={thumbnailUrl}
                        alt={name}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        priority={priority}
                    />
                    <div className="absolute inset-0 episode-card-overlay" />
                    <div className="absolute inset-0 bg-gradient-to-t from-primary/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                </>
            ) : (
                <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-primary/10 via-secondary/50 to-primary/5">
                    <BookOpen className="h-10 w-10 text-muted-foreground/30" />
                </div>
            )}

            {/* Status badge */}
            <div className="absolute top-3 left-3 z-10">
                <EpisodeStatusBadge
                    status={status as any}
                    size="sm"
                    showLabel={false}
                    className="shadow-lg backdrop-blur-sm"
                />
            </div>
        </div>
    );
}

interface EpisodeInfoProps {
    name: string;
    description: string | null;
}

function EpisodeInfo({ name, description }: EpisodeInfoProps) {
    return (
        <div className="flex items-start justify-between gap-2">
            <div className="flex-1 space-y-1 min-w-0">
                <CardTitle className="text-base font-semibold line-clamp-1 group-hover:text-primary transition-colors">
                    {name}
                </CardTitle>
                <CardDescription className="line-clamp-2 text-xs min-h-[2.5rem]">
                    {description || "暂无描述"}
                </CardDescription>
            </div>
        </div>
    );
}

interface EpisodeBadgesProps {
    representationType?: RepresentationType | null;
    series?: { name: string } | null;
    name: string;
    episodeNumber?: number | null;
}

function EpisodeBadges({ representationType, series, episodeNumber }: EpisodeBadgesProps) {
    return (
        <div className="flex items-center gap-2 flex-wrap">
            <RepresentationTypeBadge representationType={representationType} size="sm" />
            <Badge
                variant={series ? "success" : "outline"}
                className={series ? "h-5 gap-1 px-2 text-[10px]" : "h-5 gap-1 px-2 text-[10px] text-muted-foreground"}
            >
                <Layers className="h-3 w-3" />
                {series ? "系列剧集" : "独立剧集"}
            </Badge>
            {series && (
                <span className="inline-flex items-center gap-1 text-[10px] text-primary bg-primary/10 px-2 py-0.5 rounded-full max-w-[60%]">
                    <Link2 className="h-3 w-3 shrink-0" />
                    <span className="font-medium truncate">
                        {series.name}
                        {episodeNumber ? ` · E${episodeNumber}` : ""}
                    </span>
                </span>
            )}
        </div>
    );
}

interface EpisodeStatsProps {
    panelCount?: number;
    characterCount?: number;
    sceneCount?: number;
}

function EpisodeStats({ panelCount, characterCount, sceneCount }: EpisodeStatsProps) {
    const hasStats = panelCount !== undefined || characterCount !== undefined || sceneCount !== undefined;
    if (!hasStats) return null;

    return (
        <div className="flex items-center gap-4 pt-2 text-xs text-muted-foreground">
            {panelCount !== undefined && (
                <StatItem icon={ImageIcon} value={panelCount} />
            )}
            {characterCount !== undefined && (
                <StatItem icon={Users} value={characterCount} />
            )}
            {sceneCount !== undefined && (
                <StatItem icon={Film} value={sceneCount} />
            )}
        </div>
    );
}

interface StatItemProps {
    icon: React.ElementType;
    value: number;
}

function StatItem({ icon: Icon, value }: StatItemProps) {
    return (
        <div className="flex items-center gap-1.5">
            <Icon className="h-3.5 w-3.5" />
            <span className="font-medium">{value}</span>
        </div>
    );
}

interface ProgressBarProps {
    value: number;
}

function ProgressBar({ value }: ProgressBarProps) {
    if (value <= 0) return null;

    return (
        <div className="pt-2">
            <div className="h-1 rounded-full bg-muted overflow-hidden">
                <div
                    className="h-full rounded-full gradient-primary transition-all duration-500"
                    style={{ width: `${value}%` }}
                />
            </div>
        </div>
    );
}
