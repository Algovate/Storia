import Link from "next/link";
import prisma from "@/lib/db";
import { ProjectsList } from "@/components/project/ProjectsList";
import { DashboardToastProvider } from "./DashboardToastProvider";
import { Button, Card, CardContent } from "@/components/ui";
import { Header, PageContainer, PageHeader } from "@/components/layout";
import { Plus, BookOpen, TrendingUp, Clock } from "lucide-react";
import type { Project } from "@prisma/client";
import type { ProjectWithCounts } from "@/types/projectFilters";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
    const projects = await prisma.project.findMany({
        orderBy: { updatedAt: "desc" },
        include: {
            _count: {
                select: {
                    panels: true,
                    characters: true,
                },
            },
            story: {
                include: {
                    _count: {
                        select: {
                            scenes: true,
                        },
                    },
                },
            },
        },
    });

    // Calculate statistics
    const inProgressCount = projects.filter(
        (p: Project) => p.status !== "DONE" && p.status !== "INIT"
    ).length;

    const totalPanels = projects.reduce((sum, p) => sum + (p._count?.panels || 0), 0);
    const totalCharacters = projects.reduce((sum, p) => sum + (p._count?.characters || 0), 0);

    // Transform projects to include counts
    const projectsWithCounts: ProjectWithCounts[] = projects.map(p => {
        const project = p as Project & {
            _count?: {
                panels?: number;
                characters?: number;
            };
            story?: {
                _count?: {
                    scenes?: number;
                };
            } | null;
        };
        return {
            ...project,
            panelCount: project._count?.panels || 0,
            characterCount: project._count?.characters || 0,
            sceneCount: project.story?._count?.scenes || 0,
        };
    });

    return (
        <DashboardToastProvider>
            <div className="min-h-screen bg-background">
                <Header showNewProject={true} />

                <main className="py-8 md:py-12">
                    <PageContainer>
                        {/* Hero section with stats */}
                        <div className="mb-8">
                            <PageHeader
                                title="我的项目"
                                description="管理您的所有漫画创作。创建新故事，或继续编辑现有作品。"
                                icon={BookOpen}
                            />

                            {/* Enhanced stats */}
                            {projects.length > 0 && (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mt-6">
                                    <Card>
                                        <CardContent className="p-4">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="text-sm text-muted-foreground">总项目数</p>
                                                    <p className="text-2xl font-bold mt-1">{projects.length}</p>
                                                </div>
                                                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                                                    <BookOpen className="h-6 w-6 text-primary" />
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                    <Card>
                                        <CardContent className="p-4">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="text-sm text-muted-foreground">进行中</p>
                                                    <p className="text-2xl font-bold mt-1">{inProgressCount}</p>
                                                </div>
                                                <div className="h-12 w-12 rounded-lg bg-yellow-500/10 flex items-center justify-center">
                                                    <TrendingUp className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                    <Card>
                                        <CardContent className="p-4">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="text-sm text-muted-foreground">已完成</p>
                                                    <p className="text-2xl font-bold mt-1">
                                                        {projects.filter((p: Project) => p.status === "DONE").length}
                                                    </p>
                                                </div>
                                                <div className="h-12 w-12 rounded-lg bg-green-500/10 flex items-center justify-center">
                                                    <Clock className="h-6 w-6 text-green-600 dark:text-green-400" />
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                    <Card className="hidden lg:block">
                                        <CardContent className="p-4">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="text-sm text-muted-foreground">总分镜</p>
                                                    <p className="text-2xl font-bold mt-1">{totalPanels}</p>
                                                </div>
                                                <div className="h-12 w-12 rounded-lg bg-blue-500/10 flex items-center justify-center">
                                                    <BookOpen className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                    <Card className="hidden lg:block">
                                        <CardContent className="p-4">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="text-sm text-muted-foreground">总角色</p>
                                                    <p className="text-2xl font-bold mt-1">{totalCharacters}</p>
                                                </div>
                                                <div className="h-12 w-12 rounded-lg bg-purple-500/10 flex items-center justify-center">
                                                    <BookOpen className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </div>
                            )}
                        </div>

                        {/* Projects list with filters */}
                        {projects.length === 0 ? (
                            <Card className="border-2 border-dashed">
                                <CardContent className="py-24 text-center">
                                    <div className="mb-6 h-24 w-24 rounded-2xl bg-gradient-to-br from-primary/10 via-accent/10 to-primary/5 flex items-center justify-center ring-2 ring-primary/20 mx-auto">
                                        <BookOpen className="h-12 w-12 text-primary/70" />
                                    </div>
                                    <h2 className="text-2xl font-semibold mb-3">开始您的创作之旅</h2>
                                    <p className="text-muted-foreground mb-8 max-w-md mx-auto text-base leading-relaxed">
                                        Storia 帮助您通过 AI 保持角色一致性，轻松创作连贯的漫画故事。
                                        <br />
                                        <span className="text-sm">现在就开始创建您的第一个项目吧。</span>
                                    </p>
                                    <Link href="/projects/new">
                                        <Button size="lg" className="h-12 px-8 text-base">
                                            <Plus className="mr-2 h-5 w-5" />
                                            创建第一个项目
                                        </Button>
                                    </Link>
                                </CardContent>
                            </Card>
                        ) : (
                            <ProjectsList projects={projectsWithCounts} />
                        )}
                    </PageContainer>
                </main>
            </div>
        </DashboardToastProvider>
    );
}
