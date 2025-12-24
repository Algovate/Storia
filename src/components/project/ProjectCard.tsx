"use client";

import Link from "next/link";
import { Project } from "@prisma/client";
import { Card, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui";
import { ProjectStatusBadge } from "./ProjectStatusBadge";
import { formatRelativeTime } from "@/lib/utils";
import { BookOpen, Clock } from "lucide-react";

interface ProjectCardProps {
    project: Project;
}

export function ProjectCard({ project }: ProjectCardProps) {
    return (
        <Link href={`/projects/${project.id}`} className="block h-full">
            <Card variant="interactive" className="h-full group overflow-hidden flex flex-col hover:ring-2 hover:ring-primary/20">
                {/* Preview Thumbnail Placeholder */}
                <div className="h-32 bg-gradient-to-br from-primary/5 via-accent/5 to-primary/5 group-hover:from-primary/10 group-hover:to-accent/10 transition-colors flex items-center justify-center border-b">
                    <BookOpen className="h-8 w-8 text-muted-foreground/30 group-hover:text-primary/40 transition-colors" />
                </div>

                <CardHeader className="p-4 pb-2 space-y-2 flex-1">
                    <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-base font-semibold line-clamp-1 group-hover:text-primary transition-colors">
                            {project.name}
                        </CardTitle>
                        <ProjectStatusBadge status={project.status} size="sm" showLabel={false} />
                    </div>
                    <CardDescription className="line-clamp-2 text-xs h-8">
                        {project.description || "暂无描述"}
                    </CardDescription>
                </CardHeader>

                <CardFooter className="p-4 pt-0 text-xs text-muted-foreground mt-auto">
                    <div className="flex items-center justify-between w-full">
                        <div className="flex items-center gap-1.5 bg-secondary/50 px-2 py-1 rounded-md">
                            <Clock className="h-3 w-3" />
                            <span>{formatRelativeTime(project.updatedAt)}</span>
                        </div>
                        {/* Placeholder for future "Page count" or similar metric */}
                    </div>
                </CardFooter>
            </Card>
        </Link>
    );
}
