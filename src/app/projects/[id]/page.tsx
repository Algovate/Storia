import { notFound } from "next/navigation";
import Link from "next/link";
import prisma from "@/lib/db";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui";
import { Header, Sidebar, PageContainer, PageHeader, Breadcrumb } from "@/components/layout";
import { ProjectStatusBadge, ProjectActions, NextStepSuggestion, ProjectThumbnailManager } from "@/components/project";
import {
    BookText,
    Users,
    LayoutGrid,
    Download,
    Users as UsersIcon,
    FileText,
    Image as ImageIcon,
    ArrowRight,
} from "lucide-react";
import { PROJECT_STATUS_CONFIG } from "@/lib/constants";
import { getEntityNavigationSteps } from "@/lib/navigation";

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

    const statusConfig = PROJECT_STATUS_CONFIG[project.status];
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
                    <div className="py-8">
                        <PageContainer>
                            <Breadcrumb
                                items={[
                                    { label: "项目", href: "/" },
                                    { label: project.name },
                                ]}
                                className="mb-6"
                            />

                            <div className="mb-8">
                                <div className="flex items-start justify-between gap-4 mb-4">
                                    <div className="flex-1 min-w-0">
                                        <h1 className="text-3xl font-bold tracking-tight mb-2">
                                            {project.name}
                                        </h1>
                                        {project.description && (
                                            <p className="text-muted-foreground max-w-2xl">
                                                {project.description}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 flex-shrink-0">
                                        <ProjectStatusBadge status={project.status} />
                                        <ProjectActions projectId={id} projectName={project.name} />
                                    </div>
                                </div>

                            </div>

                            {/* Next step suggestion */}
                            <div className="mb-8">
                                <NextStepSuggestion projectId={id} project={project} />
                            </div>

                            {/* Thumbnail manager */}
                            <div className="mb-8">
                                <ProjectThumbnailManager
                                    projectId={id}
                                    project={project}
                                    panels={project.panels}
                                />
                            </div>

                            {/* Entity overview cards */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                                {/* Story card */}
                                <Link href={`/projects/${id}/story`}>
                                    <Card variant="interactive" className="h-full hover:shadow-lg transition-shadow">
                                        <CardHeader>
                                            <div className="flex items-center justify-between">
                                                <CardTitle className="text-lg">故事</CardTitle>
                                                <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                                                    <BookText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CardContent>
                                            {project.story ? (
                                                <>
                                                    <div className="space-y-2">
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-sm text-muted-foreground">场景数量</span>
                                                            <span className="text-lg font-semibold">
                                                                {project.story.scenes?.length || 0}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-sm text-muted-foreground">状态</span>
                                                            <span className="text-sm font-medium text-green-600 dark:text-green-400">
                                                                已创建
                                                            </span>
                                                        </div>
                                                    </div>
                                                    {project.story.rawText && (
                                                        <p className="text-xs text-muted-foreground mt-3 line-clamp-2">
                                                            {project.story.rawText.substring(0, 100)}
                                                            {project.story.rawText.length > 100 ? "..." : ""}
                                                        </p>
                                                    )}
                                                </>
                                            ) : (
                                                <p className="text-sm text-muted-foreground">尚未创建故事</p>
                                            )}
                                            <div className="mt-4 flex items-center text-sm text-primary">
                                                查看详情
                                                <ArrowRight className="h-4 w-4 ml-1" />
                                            </div>
                                        </CardContent>
                                    </Card>
                                </Link>

                                {/* Characters card */}
                                <Link href={`/projects/${id}/characters`}>
                                    <Card variant="interactive" className="h-full hover:shadow-lg transition-shadow">
                                        <CardHeader>
                                            <div className="flex items-center justify-between">
                                                <CardTitle className="text-lg">角色</CardTitle>
                                                <div className="h-10 w-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                                                    <Users className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CardContent>
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-sm text-muted-foreground">角色数量</span>
                                                    <span className="text-lg font-semibold">
                                                        {project.characters.length}
                                                    </span>
                                                </div>
                                                <div className="flex items-center justify-between">
                                                    <span className="text-sm text-muted-foreground">母图确认</span>
                                                    <span className="text-sm font-medium">
                                                        {project.characters.filter((c) => c.referenceImage?.isConfirmed).length} / {project.characters.length}
                                                    </span>
                                                </div>
                                            </div>
                                            {project.characters.length > 0 && (
                                                <div className="mt-3 space-y-1">
                                                    {project.characters.slice(0, 2).map((char) => (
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
                                            <div className="mt-4 flex items-center text-sm text-primary">
                                                管理角色
                                                <ArrowRight className="h-4 w-4 ml-1" />
                                            </div>
                                        </CardContent>
                                    </Card>
                                </Link>

                                {/* Panels card */}
                                <Link href={`/projects/${id}/panels`}>
                                    <Card variant="interactive" className="h-full hover:shadow-lg transition-shadow">
                                        <CardHeader>
                                            <div className="flex items-center justify-between">
                                                <CardTitle className="text-lg">漫画格</CardTitle>
                                                <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                                                    <LayoutGrid className="h-5 w-5 text-green-600 dark:text-green-400" />
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CardContent>
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-sm text-muted-foreground">总数</span>
                                                    <span className="text-lg font-semibold">
                                                        {project.panels.length}
                                                    </span>
                                                </div>
                                                <div className="flex items-center justify-between">
                                                    <span className="text-sm text-muted-foreground">已生成</span>
                                                    <span className="text-sm font-medium">
                                                        {project.panels.filter((p) => p.imageUrl).length}
                                                    </span>
                                                </div>
                                                {project.panels.length > 0 && (
                                                    <div className="mt-2">
                                                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                                                            <div
                                                                className="h-full bg-green-500 transition-all duration-300"
                                                                style={{
                                                                    width: `${(project.panels.filter((p) => p.imageUrl).length / project.panels.length) * 100}%`,
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="mt-4 flex items-center text-sm text-primary">
                                                查看分镜
                                                <ArrowRight className="h-4 w-4 ml-1" />
                                            </div>
                                        </CardContent>
                                    </Card>
                                </Link>
                            </div>
                        </PageContainer>
                    </div>
                </main>
            </div>
        </div>
    );
}
