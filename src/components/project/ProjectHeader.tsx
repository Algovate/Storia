import { ProjectStatusBadge, ProjectActions } from "@/components/project";
import { ProjectStatus } from "@prisma/client";

interface ProjectHeaderProps {
    projectId: string;
    projectName: string;
    projectDescription: string | null;
    projectStatus: ProjectStatus;
}

export function ProjectHeader({
    projectId,
    projectName,
    projectDescription,
    projectStatus,
}: ProjectHeaderProps) {
    return (
        <div className="mb-8">
            <div className="flex items-start justify-between gap-4 mb-4">
                <div className="flex-1 min-w-0">
                    <h1 className="text-3xl font-bold tracking-tight mb-2">{projectName}</h1>
                    {projectDescription && (
                        <p className="text-muted-foreground max-w-2xl">{projectDescription}</p>
                    )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                    <ProjectStatusBadge status={projectStatus} />
                    <ProjectActions projectId={projectId} projectName={projectName} />
                </div>
            </div>
        </div>
    );
}

