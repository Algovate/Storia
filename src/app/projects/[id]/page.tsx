import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import prisma from "@/lib/db";
import { Header, PageContainer } from "@/components/layout";
import { ProjectStatusBadge, ComicModeBadge } from "@/components/project";
import { BookText, LayoutGrid, Sparkles, ArrowRight } from "lucide-react";
import { PROJECT_STATUS_CONFIG } from "@/lib/constants";
import type { Panel } from "@prisma/client";

interface ProjectPageProps {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function ProjectPage({ params, searchParams }: ProjectPageProps) {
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

    // Smart Redirection Logic
    const { redirect: shouldRedirect } = await searchParams;
    if (shouldRedirect === "true") {
        const hasStory = (project.story?.rawText?.length || 0) > 10 || (project.story?.scenes?.length || 0) > 0;

        if (!hasStory) {
            redirect(`/projects/${id}/story`);
        } else {
            redirect(`/projects/${id}/panels`);
        }
    }

    // Quick stats
    const sceneCount = project.story?.scenes?.length || 0;
    const charCount = project.characters.length;
    const panelCount = project.panels.length;
    const generatedPanelCount = project.panels.filter((p: Panel) => p.imageUrl).length;

    // Recent panels for preview
    const recentPanels = project.panels
        .filter((p: Panel) => p.imageUrl)
        .slice(0, 6);

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Header
                showNewProject={true}
                projectName={project.name}
                projectStatus={PROJECT_STATUS_CONFIG[project.status as keyof typeof PROJECT_STATUS_CONFIG]?.label}
            />

            <main className="flex-1 overflow-y-auto">
                <PageContainer maxWidth="full" className="max-w-[1920px] px-6 lg:px-8 py-12">
                    {/* Project Header */}
                    <div className="flex flex-col items-center text-center mb-12">
                        <div className="h-20 w-20 rounded-2xl gradient-primary flex items-center justify-center shadow-2xl shadow-primary/20 ring-1 ring-white/20 mb-6">
                            <Sparkles className="h-10 w-10 text-white" />
                        </div>
                        <h1 className="text-3xl font-bold tracking-tight mb-3">{project.name}</h1>
                        <p className="text-muted-foreground max-w-2xl mb-6">
                            {project.description || "暂无项目描述"}
                        </p>
                        <div className="flex items-center gap-3">
                            <ProjectStatusBadge status={project.status} />
                            <ComicModeBadge mode={project.comicMode} />
                        </div>
                    </div>

                    {/* Launchpad Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
                        {/* Story Workshop Card */}
                        <Link href={`/projects/${id}/story`} className="group">
                            <div className="h-full bg-card hover:bg-accent/50 border rounded-xl p-8 transition-all duration-300 hover:shadow-lg relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                                    <BookText className="h-32 w-32" />
                                </div>
                                <div className="relative z-10">
                                    <div className="h-12 w-12 rounded-lg bg-blue-500/10 flex items-center justify-center mb-6 text-blue-600 dark:text-blue-400">
                                        <BookText className="h-6 w-6" />
                                    </div>
                                    <h2 className="text-2xl font-semibold mb-2">故事工坊</h2>
                                    <p className="text-muted-foreground mb-6">编写剧本，设定角色，规划分镜结构。</p>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-background/50 rounded-lg p-3">
                                            <div className="text-2xl font-bold">{sceneCount}</div>
                                            <div className="text-xs text-muted-foreground">场景数量</div>
                                        </div>
                                        <div className="bg-background/50 rounded-lg p-3">
                                            <div className="text-2xl font-bold">{charCount}</div>
                                            <div className="text-xs text-muted-foreground">角色数量</div>
                                        </div>
                                    </div>

                                    <div className="mt-6 flex items-center text-primary font-medium group-hover:underline">
                                        进入故事工坊 <ArrowRight className="ml-2 h-4 w-4" />
                                    </div>
                                </div>
                            </div>
                        </Link>

                        {/* Creation Workshop Card */}
                        <Link href={`/projects/${id}/panels`} className="group">
                            <div className="h-full bg-card hover:bg-accent/50 border rounded-xl p-8 transition-all duration-300 hover:shadow-lg relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                                    <LayoutGrid className="h-32 w-32" />
                                </div>
                                <div className="relative z-10">
                                    <div className="h-12 w-12 rounded-lg bg-purple-500/10 flex items-center justify-center mb-6 text-purple-600 dark:text-purple-400">
                                        <Sparkles className="h-6 w-6" />
                                    </div>
                                    <h2 className="text-2xl font-semibold mb-2">创作工坊</h2>
                                    <p className="text-muted-foreground mb-6">AI 生成图像，制作动态视频，导出作品。</p>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-background/50 rounded-lg p-3">
                                            <div className="text-2xl font-bold">{panelCount}</div>
                                            <div className="text-xs text-muted-foreground">分镜总数</div>
                                        </div>
                                        <div className="bg-background/50 rounded-lg p-3">
                                            <div className="text-2xl font-bold">{generatedPanelCount}</div>
                                            <div className="text-xs text-muted-foreground">已生成</div>
                                        </div>
                                    </div>

                                    <div className="mt-6 flex items-center text-primary font-medium group-hover:underline">
                                        进入创作工坊 <ArrowRight className="ml-2 h-4 w-4" />
                                    </div>
                                </div>
                            </div>
                        </Link>
                    </div>

                    {/* Quick Preview */}
                    {recentPanels.length > 0 && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-semibold">最近生成</h3>
                                <Link href={`/projects/${id}/panels`} className="text-sm text-primary hover:underline">
                                    查看全部
                                </Link>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
                                {recentPanels.map((panel: Panel) => (
                                    <div key={panel.id} className="aspect-square relative rounded-lg overflow-hidden bg-muted group">
                                        {panel.imageUrl && (
                                            <div style={{ position: 'relative', width: '100%', height: '100%' }}>
                                                <Image
                                                    src={panel.imageUrl}
                                                    alt={`Panel ${panel.order}`}
                                                    fill
                                                    sizes="(max-width: 768px) 33vw, (max-width: 1200px) 16vw, 10vw"
                                                    className="object-cover w-full h-full transition-transform duration-300 group-hover:scale-110"
                                                />
                                            </div>
                                        )}
                                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                                        <div className="absolute bottom-2 right-2 text-xs font-medium text-white bg-black/50 px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                                            #{panel.order + 1}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </PageContainer>
            </main>
        </div>
    );
}
