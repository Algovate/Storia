"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Project } from "@prisma/client";
import { Card } from "@/components/ui";
import { ProjectStatusBadge } from "./ProjectStatusBadge";
import { ComicModeBadge } from "./ComicModeBadge";
import { DeleteProjectButton } from "./DeleteProjectButton";
import { formatRelativeTime } from "@/lib/utils";
import { BookOpen, Clock, FileText, Users, ImageIcon, MoreVertical } from "lucide-react";
import { Button } from "@/components/ui";

interface ProjectListCardProps {
    project: Project;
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

export function ProjectListCard({ project, panelCount, characterCount, sceneCount }: ProjectListCardProps) {
    const router = useRouter();
    const [showMenu, setShowMenu] = useState(false);

    return (
        <div className="relative group">
            <Link href={`/projects/${project.id}?redirect=true`} className="block">
                <Card variant="interactive" className="overflow-hidden hover:ring-2 hover:ring-primary/20 transition-all duration-300">
                    <div className="flex items-center gap-4 p-4">
                        {/* Thumbnail */}
                        <div className="h-20 w-20 rounded-lg border relative overflow-hidden bg-gradient-to-br from-primary/5 via-accent/5 to-primary/5 flex-shrink-0">
                            {project.thumbnailUrl ? (
                                <Image
                                    src={project.thumbnailUrl}
                                    alt={project.name}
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
                                            {project.name}
                                        </h3>
                                        <ProjectStatusBadge status={project.status} size="sm" showLabel={true} />
                                        <ComicModeBadge mode={project.comicMode} size="sm" />
                                    </div>
                                    {project.description && (
                                        <p className="text-sm text-muted-foreground line-clamp-1">
                                            {project.description}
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
                                    <RelativeTime date={project.updatedAt} />
                                </div>
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2 flex-shrink-0">
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                                <DeleteProjectButton
                                    projectId={project.id}
                                    projectName={project.name}
                                    variant="ghost"
                                    size="sm"
                                    onDeleted={() => {
                                        router.refresh();
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                </Card>
            </Link>
        </div>
    );
}

