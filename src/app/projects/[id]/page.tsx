import { notFound } from "next/navigation";
import prisma from "@/lib/db";
import { Header, Sidebar, PageContainer } from "@/components/layout";
import { EntityOverviewCard, ProjectStatusBadge, ProjectActions, ComicModeBadge } from "@/components/project";
import { BookText, Users, LayoutGrid } from "lucide-react";
import { PROJECT_STATUS_CONFIG } from "@/lib/constants";
import { getEntityNavigationSteps } from "@/lib/navigation";
import type { Character, ReferenceImage, Panel } from "@prisma/client";

interface ProjectPageProps {
    params: Promise<{ id: string }>;
}

export default async function ProjectPage({ params }: ProjectPageProps) {
    const { id } = await params;

    const project = await prisma.project.findUnique({
        where: { id },
        include: {
            story: {
                include: {
                    scenes: {
                        orderBy: { order: "asc" },
                    },
                },
            },
            characters: {
                include: { referenceImage: true },
            },
            panels: {
                orderBy: { order: "asc" },
            },
        },
    });

    if (!project) {
        notFound();
    }

    const statusConfig = PROJECT_STATUS_CONFIG[project.status as keyof typeof PROJECT_STATUS_CONFIG];
    const sidebarSteps = getEntityNavigationSteps(id, project);

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Header
                showNewProject={true}
                projectName={project.name}
                projectStatus={statusConfig.label}
            />

            <div className="flex flex-1 overflow-hidden">
                <Sidebar projectId={id} steps={sidebarSteps} />

                <main className="flex-1 overflow-y-auto">
                    <div className="py-4">
                        <PageContainer>
                            {/* Compact header: Project name, description, and actions */}
                            <div className="mb-4">
                                <div className="flex items-center justify-between gap-4 flex-wrap">
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h1 className="text-xl font-semibold tracking-tight truncate">{project.name}</h1>
                                                <ComicModeBadge mode={project.comicMode} size="sm" />
                                            </div>
                                            {project.description && (
                                                <p className="text-xs text-muted-foreground truncate mt-1">{project.description}</p>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 flex-shrink-0">
                                        <ProjectStatusBadge status={project.status} />
                                        <ProjectActions projectId={id} projectName={project.name} />
                                    </div>
                                </div>
                            </div>

                            {/* Entity overview cards */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {/* Story card */}
                                <EntityOverviewCard
                                    title="故事"
                                    icon={BookText}
                                    iconColor="bg-blue-500/10 text-blue-600 dark:text-blue-400"
                                    href={`/projects/${id}/story`}
                                    stats={[
                                        {
                                            label: "场景数量",
                                            value: project.story?.scenes?.length || 0,
                                        },
                                        {
                                            label: "状态",
                                            value: "已创建",
                                            highlight: true,
                                        },
                                    ]}
                                    footerText="查看详情"
                                    isEmpty={!project.story}
                                    emptyState={<p className="text-sm text-muted-foreground">尚未创建故事</p>}
                                >
                                    {project.story?.rawText && (
                                        <p className="text-xs text-muted-foreground mt-3 line-clamp-2">
                                            {project.story.rawText.substring(0, 100)}
                                            {project.story.rawText.length > 100 ? "..." : ""}
                                        </p>
                                    )}
                                </EntityOverviewCard>

                                {/* Characters card */}
                                <EntityOverviewCard
                                    title="角色"
                                    icon={Users}
                                    iconColor="bg-purple-500/10 text-purple-600 dark:text-purple-400"
                                    href={`/projects/${id}/characters`}
                                    stats={[
                                        {
                                            label: "角色数量",
                                            value: project.characters.length,
                                        },
                                        {
                                            label: "母图确认",
                                            value: `${project.characters.filter((c: Character & { referenceImage: ReferenceImage | null }) => c.referenceImage?.isConfirmed).length} / ${project.characters.length}`,
                                        },
                                    ]}
                                    footerText="管理角色"
                                >
                                    {project.characters.length > 0 && (
                                        <div className="mt-3 space-y-1">
                                            {project.characters.slice(0, 2).map((char: Character) => (
                                                <div key={char.id} className="text-xs text-muted-foreground">
                                                    • {char.name}
                                                </div>
                                            ))}
                                            {project.characters.length > 2 && (
                                                <div className="text-xs text-muted-foreground">
                                                    ...还有 {project.characters.length - 2} 个角色
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </EntityOverviewCard>

                                {/* Panels card */}
                                <EntityOverviewCard
                                    title="漫画格"
                                    icon={LayoutGrid}
                                    iconColor="bg-green-500/10 text-green-600 dark:text-green-400"
                                    href={`/projects/${id}/panels`}
                                    stats={[
                                        {
                                            label: "总数",
                                            value: project.panels.length,
                                        },
                                        {
                                            label: "已生成",
                                            value: project.panels.filter((p: Panel) => p.imageUrl).length,
                                        },
                                    ]}
                                    footerText="查看分镜"
                                >
                                    {project.panels.length > 0 && (
                                        <div className="mt-2">
                                            <div className="h-2 bg-muted rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-green-500 transition-all duration-300"
                                                    style={{
                                                        width: `${(project.panels.filter((p: Panel) => p.imageUrl).length / project.panels.length) * 100}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </EntityOverviewCard>
                            </div>
                        </PageContainer>
                    </div>
                </main>
            </div>
        </div>
    );
}
