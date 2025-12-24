import Link from "next/link";
import prisma from "@/lib/db";
import { ProjectCard } from "@/components/project";
import { Button, Card, CardContent } from "@/components/ui";
import { Header, PageContainer, PageHeader } from "@/components/layout";
import { Plus, BookOpen, Search, Filter, TrendingUp, Clock } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
    const projects = await prisma.project.findMany({
        orderBy: { updatedAt: "desc" },
    });

    const inProgressCount = projects.filter(
        (p) => p.status !== "DONE" && p.status !== "INIT"
    ).length;

    return (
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
                            action={
                                projects.length > 0 && (
                                    <Link href="/projects/new">
                                        <Button size="sm">
                                            <Plus className="mr-2 h-4 w-4" />
                                            新建项目
                                        </Button>
                                    </Link>
                                )
                            }
                        />

                        {/* Quick stats */}
                        {projects.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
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
                                                    {projects.filter((p) => p.status === "DONE").length}
                                                </p>
                                            </div>
                                            <div className="h-12 w-12 rounded-lg bg-green-500/10 flex items-center justify-center">
                                                <Clock className="h-6 w-6 text-green-600 dark:text-green-400" />
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                        )}
                    </div>

                    {/* Search and filter bar (UI only for now) */}
                    {projects.length > 0 && (
                        <div className="mb-6 flex items-center gap-3">
                            <div className="flex-1 relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <input
                                    type="text"
                                    placeholder="搜索项目..."
                                    className="w-full pl-10 pr-4 h-10 rounded-lg border border-input bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                    disabled
                                />
                            </div>
                            <Button variant="outline" size="icon" disabled>
                                <Filter className="h-4 w-4" />
                            </Button>
                        </div>
                    )}

                    {/* Projects grid */}
                    {projects.length === 0 ? (
                        <Card className="border-2 border-dashed">
                            <CardContent className="py-24 text-center">
                                <div className="mb-6 h-20 w-20 rounded-2xl bg-primary/5 flex items-center justify-center ring-1 ring-primary/10 mx-auto">
                                    <BookOpen className="h-10 w-10 text-primary/60" />
                                </div>
                                <h2 className="text-xl font-semibold mb-2">开始您的创作之旅</h2>
                                <p className="text-muted-foreground mb-8 max-w-md mx-auto text-sm leading-relaxed">
                                    Storia 帮助您通过 AI 保持角色一致性，轻松创作连贯的漫画故事。
                                    <br />现在就开始创建您的第一个项目吧。
                                </p>
                                <Link href="/projects/new">
                                    <Button size="lg" className="h-12 px-8">
                                        <Plus className="mr-2 h-5 w-5" />
                                        创建第一个项目
                                    </Button>
                                </Link>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {projects.map((project, index) => (
                                <div
                                    key={project.id}
                                    className="h-64 animate-in slide-up"
                                    style={{ animationDelay: `${index * 50}ms` }}
                                >
                                    <ProjectCard project={project} />
                                </div>
                            ))}

                            {/* New Project Placeholder Card */}
                            <Link href="/projects/new" className="block h-64 group">
                                <Card variant="interactive" className="h-full border-2 border-dashed">
                                    <CardContent className="h-full flex flex-col items-center justify-center gap-3 text-muted-foreground group-hover:text-primary transition-colors">
                                        <div className="h-12 w-12 rounded-full bg-background shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform duration-300 ring-1 ring-border">
                                            <Plus className="h-6 w-6" />
                                        </div>
                                        <span className="font-medium text-sm">创建新项目</span>
                                    </CardContent>
                                </Card>
                            </Link>
                        </div>
                    )}
                </PageContainer>
            </main>
        </div>
    );
}
