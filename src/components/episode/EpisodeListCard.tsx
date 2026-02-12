"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { Episode } from "@/types/episode";
import { Badge, Card } from "@/components/ui";
import { EpisodeStatusBadge } from "./EpisodeStatusBadge";
import { RepresentationTypeBadge } from "./ComicModeBadge";
import { DeleteEpisodeButton } from "./DeleteEpisodeButton";
import { formatRelativeTime } from "@/lib/infra/utils";
import { BookOpen, Clock, FileText, ImageIcon, Layers, Users } from "lucide-react";

interface EpisodeListCardProps {
    episode: Episode;
    panelCount?: number;
    characterCount?: number;
    sceneCount?: number;
}

// Client-only time display component
function RelativeTime({ date }: { date: Date | string }) {
    const [timeString, setTimeString] = useState<string>("");

    useEffect(() => {
        setTimeString(formatRelativeTime(date));
        const interval = setInterval(() => {
            setTimeString(formatRelativeTime(date));
        }, 60000);
        return () => clearInterval(interval);
    }, [date]);

    if (!timeString) return <span className="w-12" />;
    return <span>{timeString}</span>;
}

export function EpisodeListCard({ episode, panelCount, characterCount, sceneCount }: EpisodeListCardProps) {
    const router = useRouter();

    return (
        <div className="relative group">
            <Card variant="interactive" className="relative overflow-hidden hover:ring-2 hover:ring-primary/20 transition-all duration-300">
                <Link href={`/episodes/${episode.id}?redirect=true`} className="block">
                    <div className="flex items-center gap-4 p-4 pr-16">
                        {/* Thumbnail */}
                        <div className="h-20 w-20 rounded-lg border relative overflow-hidden bg-gradient-to-br from-primary/5 via-accent/5 to-primary/5 flex-shrink-0">
                            {episode.thumbnailUrl ? (
                                <Image
                                    src={episode.thumbnailUrl}
                                    alt={episode.name}
                                    fill
                                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                                    sizes="80px"
                                />
                            ) : (
                                <div className="h-full w-full flex items-center justify-center">
                                    <BookOpen className="h-8 w-8 text-muted-foreground/30 group-hover:text-primary/40 transition-colors" />
                                </div>
                            )}
                        </div>

                        {/* Main content */}
                        <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-4 mb-2">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <h3 className="text-base font-semibold line-clamp-1 group-hover:text-primary transition-colors">
                                            {episode.name}
                                        </h3>
                                        <EpisodeStatusBadge status={episode.status} size="sm" showLabel={true} />
                                        <RepresentationTypeBadge representationType={episode.representationType} size="sm" />
                                        <Badge
                                            variant={episode.series ? "success" : "outline"}
                                            className={episode.series ? "h-5 gap-1 px-2 text-[10px]" : "h-5 gap-1 px-2 text-[10px] text-muted-foreground"}
                                        >
                                            <Layers className="h-3 w-3" />
                                            {episode.series ? "系列剧集" : "独立剧集"}
                                        </Badge>
                                    </div>
                                    {episode.description && (
                                        <p className="text-sm text-muted-foreground line-clamp-1">
                                            {episode.description}
                                        </p>
                                    )}
                                    {episode.series && (
                                        <p className="text-xs text-primary mt-1 line-clamp-1">
                                            系列：{episode.series.name}
                                            {episode.episodeNumber ? ` · E${episode.episodeNumber}` : ""}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Stats */}
                            <div className="flex items-center gap-4 text-xs text-muted-foreground mt-2">
                                {panelCount !== undefined && (
                                    <div className="flex items-center gap-1">
                                        <ImageIcon className="h-3 w-3" />
                                        <span>{panelCount} 分镜</span>
                                    </div>
                                )}
                                {characterCount !== undefined && (
                                    <div className="flex items-center gap-1">
                                        <Users className="h-3 w-3" />
                                        <span>{characterCount} 角色</span>
                                    </div>
                                )}
                                {sceneCount !== undefined && (
                                    <div className="flex items-center gap-1">
                                        <FileText className="h-3 w-3" />
                                        <span>{sceneCount} 场景</span>
                                    </div>
                                )}
                                <div className="flex items-center gap-1 ml-auto">
                                    <Clock className="h-3 w-3" />
                                    <RelativeTime date={episode.updatedAt} />
                                </div>
                            </div>
                        </div>
                    </div>
                </Link>

                {/* Actions - Positioned absolutely to avoid nesting in Link */}
                <div className="absolute right-4 top-1/2 -translate-y-1/2 z-10 flex items-center gap-2">
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                        <DeleteEpisodeButton
                            episodeId={episode.id}
                            episodeName={episode.name}
                            variant="ghost"
                            size="sm"
                            onDeleted={() => {
                                router.refresh();
                            }}
                        />
                    </div>
                </div>
            </Card>
        </div>
    );
}
