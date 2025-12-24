import Link from "next/link";
import prisma from "@/lib/db";
import { ProjectCard } from "@/components/project";
import { Button } from "@/components/ui";
import { Plus, Sparkles, BookOpen } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
    const projects = await prisma.project.findMany({
        orderBy: { updatedAt: "desc" },
    });

    return (
        <div className="min-h-screen">
            {/* Header */}
            <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex h-16 items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-lg gradient-primary flex items-center justify-center">
                                <Sparkles className="h-5 w-5 text-white" />
                            </div>
                            <span className="text-xl font-bold gradient-text">Storia</span>
                        </div>

                        <Link href="/projects/new">
                            <Button>
                                <Plus className="mr-2 h-4 w-4" />
                                新建项目
                            </Button>
                        </Link>
                    </div>
                </div>
            </header>

            {/* Main content */}
            <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Hero section */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold tracking-tight">我的项目</h1>
                    <p className="mt-2 text-muted-foreground">
                        管理和创建一致性漫画项目
                    </p>
                </div>

                {/* Projects grid */}
                {projects.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <div className="mb-6 h-24 w-24 rounded-full bg-muted flex items-center justify-center">
                            <BookOpen className="h-12 w-12 text-muted-foreground" />
                        </div>
                        <h2 className="text-xl font-semibold mb-2">还没有项目</h2>
                        <p className="text-muted-foreground mb-6 max-w-md">
                            创建你的第一个漫画项目，输入故事，让 AI 帮你生成一致性的漫画作品
                        </p>
                        <Link href="/projects/new">
                            <Button size="lg">
                                <Plus className="mr-2 h-4 w-4" />
                                创建第一个项目
                            </Button>
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {projects.map((project) => (
                            <ProjectCard key={project.id} project={project} />
                        ))}
                    </div>
                )}
            </main>

            {/* Footer */}
            <footer className="border-t mt-auto">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6">
                    <p className="text-center text-sm text-muted-foreground">
                        Storia - 一致性漫画生成平台
                    </p>
                </div>
            </footer>
        </div>
    );
}
