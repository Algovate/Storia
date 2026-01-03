"use client";

import { ProjectCard } from "./ProjectCard";
import { Project } from "@/types/project";

interface ProjectCardWrapperProps {
    project: Project;
}

export function ProjectCardWrapper({ project }: ProjectCardWrapperProps) {
    return <ProjectCard project={project} />;
}

