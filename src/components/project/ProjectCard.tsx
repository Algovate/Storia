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
        <Link href={`/projects/${project.id}`}>
            <Card variant="interactive" className="h-full group">
                <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                        <CardTitle className="line-clamp-1 group-hover:text-primary-500 transition-colors">
                            {project.name}
                        </CardTitle>
                        <ProjectStatusBadge status={project.status} size="sm" />
                    </div>
                    <CardDescription className="line-clamp-2 min-h-[2.5rem]">
                        {project.description || "暂无描述"}
                    </CardDescription>
                </CardHeader>
                <CardFooter className="pt-3 border-t text-xs text-muted-foreground">
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-1">
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>漫画项目</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            <span>{formatRelativeTime(project.updatedAt)}</span>
                        </div>
                    </div>
                </CardFooter>
            </Card>
        </Link>
    );
}
