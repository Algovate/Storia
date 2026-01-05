"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { Project } from "@/types/project";
import { Card, CardHeader, CardTitle, CardDescription, CardFooter, Badge as UIBadge } from "@/components/ui";
import { ProjectStatusBadge } from "./ProjectStatusBadge";
import { RepresentationTypeBadge } from "./ComicModeBadge";
import { DeleteProjectButton } from "./DeleteProjectButton";
import { formatRelativeTime } from "@/lib/utils";
import { BookOpen, Clock, ImageIcon, Users, Film, Link2, Dot } from "lucide-react";

interface ProjectCardProps {
    project: Project;
    panelCount?: number;
    characterCount?: number;
    sceneCount?: number;
    isSelected?: boolean;
    onSelect?: (id: string, selected: boolean) => void;
}

// Client-only time display component to avoid hydration mismatch
function RelativeTime({ date }: { date: Date | string }) {
    const [timeString, setTimeString] = useState<string>("");

    useEffect(() => {
        setTimeString(formatRelativeTime(date));
        // Update every minute
        const interval = setInterval(() => {
            setTimeString(formatRelativeTime(date));
        }, 60000);
        return () => clearInterval(interval);
    }, [date]);

    // Return empty during SSR, actual value only on client
    if (!timeString) return <span className="w-12" />;
    return <span>{timeString}</span>;
}

export function ProjectCard({
    project,
    panelCount,
    characterCount,
    sceneCount,
    isSelected = false,
    onSelect
}: ProjectCardProps) {
    const router = useRouter();

    const handleCardClick = (e: React.MouseEvent) => {
        if (onSelect && (e.target as HTMLElement).closest('.select-checkbox')) {
            e.preventDefault();
            e.stopPropagation();
            onSelect(project.id, !isSelected);
        }
    };

    return (
        <div className="h-full relative group">
            <div
                onClick={handleCardClick}
                className={isSelected ? "ring-2 ring-primary ring-offset-2 rounded-2xl" : ""}
            >
                <Link href={`/projects/${project.id}?redirect=true`} className="block h-full">
                    <Card variant="interactive" className="h-full overflow-hidden flex flex-col hover:ring-2 hover:ring-primary/20 transition-all duration-300 rounded-2xl border border-primary/20 shadow-[0_10px_30px_rgba(88,91,255,0.08)]">
                        {/* Preview Thumbnail */}
                        <div className="h-44 border-b relative overflow-hidden bg-gradient-to-br from-primary/5 via-accent/5 to-primary/5">
                            {project.thumbnailUrl ? (
                                <>
                                    <Image
                                        src={project.thumbnailUrl}
                                        alt={project.name}
                                        fill
                                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-br from-primary/0 to-primary/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                                </>
                            ) : (
                                <div className="h-full w-full flex items-center justify-center bg-primary/5">
                                    <BookOpen className="h-10 w-10 text-muted-foreground/30" />
                                </div>
                            )}

                            {/* Floating delete button */}
                            {!onSelect && (
                                <div className="absolute top-3 right-3 z-10">
                                    <DeleteProjectButton
                                        projectId={project.id}
                                        projectName={project.name}
                                        variant="destructive"
                                        size="icon"
                                        className="h-9 w-9 shadow-lg bg-destructive text-white hover:bg-destructive/90 rounded-full"
                                        onDeleted={() => {
                                            router.refresh();
                                        }}
                                    />
                                </div>
                            )}
                        </div>

                        <CardHeader className="p-4 pb-3 space-y-2 flex-1">
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 space-y-1">
                                    <CardTitle className="text-base font-semibold line-clamp-1 text-primary">
                                        {project.name}
                                    </CardTitle>
                                    <CardDescription className="line-clamp-2 text-xs min-h-[2.5rem]">
                                        {project.description || "暂无描述"}
                                    </CardDescription>
                                </div>
                                <div className="flex items-center gap-2">
                                    {onSelect && (
                                        <input
                                            type="checkbox"
                                            checked={isSelected}
                                            onChange={(e) => {
                                                e.stopPropagation();
                                                onSelect(project.id, e.target.checked);
                                            }}
                                            onClick={(e) => e.stopPropagation()}
                                            className="select-checkbox h-4 w-4 rounded border-input cursor-pointer"
                                        />
                                    )}
                                    <ProjectStatusBadge status={project.status} size="sm" showLabel={false} />
                                </div>
                            </div>

                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <RepresentationTypeBadge representationType={project.representationType} size="sm" />
                                {project.series && (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-primary bg-primary/10 px-2 py-1 rounded-full max-w-[65%]">
                                        <Link2 className="h-3 w-3 shrink-0" />
                                        <span className="font-medium truncate">
                                            {project.series.name}
                                            {project.episodeNumber ? ` · E${project.episodeNumber}` : ""}
                                        </span>
                                    </span>
                                )}
                            </div>

                            {/* Stats */}
                            {(panelCount !== undefined || characterCount !== undefined || sceneCount !== undefined) && (
                                <div className="flex items-center gap-4 pt-2 text-xs text-muted-foreground border-t">
                                    {panelCount !== undefined && (
                                        <div className="flex items-center gap-1">
                                            <ImageIcon className="h-4 w-4" />
                                            <span>{panelCount}</span>
                                        </div>
                                    )}
                                    {characterCount !== undefined && (
                                        <div className="flex items-center gap-1">
                                            <Users className="h-4 w-4" />
                                            <span>{characterCount}</span>
                                        </div>
                                    )}
                                    {sceneCount !== undefined && (
                                        <div className="flex items-center gap-1">
                                            <Film className="h-4 w-4" />
                                            <span>{sceneCount}</span>
                                        </div>
                                    )}
                                </div>
                            )}
                        </CardHeader>

                        <CardFooter className="p-4 pt-0 text-xs text-muted-foreground mt-auto border-t">
                            <div className="flex items-center justify-between w-full">
                                <div className="flex items-center gap-1.5 bg-secondary/60 px-2 py-1 rounded-md text-muted-foreground">
                                    <Clock className="h-3 w-3" />
                                    <RelativeTime date={project.updatedAt} />
                                </div>
                            </div>
                        </CardFooter>
                    </Card>
                </Link>
            </div>
        </div>
    );
}
