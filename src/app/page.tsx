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
        <div className="min-h-screen bg-background/50 relative">
            {/* Ambient Background */}
            <div className="fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/5 via-background to-background pointer-events-none" />

            {/* Header */}
            <header className="border-b bg-background/80 backdrop-blur-md sticky top-0 z-50 supports-[backdrop-filter]:bg-background/60">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex h-16 items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-xl gradient-primary flex items-center justify-center shadow-lg shadow-primary/20 ring-1 ring-white/20">
                                <Sparkles className="h-5 w-5 text-white" />
                            </div>
                            <span className="text-xl font-bold tracking-tight">Storia</span>
                        </div>

                        <div className="flex items-center gap-4">
                            <Link href="/projects/new">
                                <Button className="shadow-primary/25">
                                    <Plus className="mr-2 h-4 w-4" />
                                    新建项目
                                </Button>
                            </Link>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main content */}
            <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 animate-in">
                {/* Hero section */}
                <div className="mb-10 flex items-end justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight mb-2">我的项目</h1>
                        <p className="text-muted-foreground max-w-lg text-sm">
                            管理您的所有漫画创作。创建新故事，或继续编辑现有作品。
                        </p>
                    </div>
                    {projects.length > 0 && (
                        <div className="hidden md:flex items-center gap-2 text-sm text-muted-foreground bg-secondary/50 px-3 py-1.5 rounded-lg border border-border/50">
                            <BookOpen className="h-4 w-4" />
                            <span>共 {projects.length} 个项目</span>
                        </div>
                    )}
                </div>

                {/* Projects grid */}
                {projects.length === 0 ? ( // Empty State
                    <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed rounded-3xl bg-card/30">
                        <div className="mb-6 h-20 w-20 rounded-2xl bg-primary/5 flex items-center justify-center ring-1 ring-primary/10">
                            <BookOpen className="h-10 w-10 text-primary/60" />
                        </div>
                        <h2 className="text-xl font-semibold mb-2">开始您的创作之旅</h2>
                        <p className="text-muted-foreground mb-8 max-w-md text-sm leading-relaxed">
                            Storia 帮助您通过 AI 保持角色一致性，轻松创作连贯的漫画故事。
                            <br />现在就开始创建您的第一个项目吧。
                        </p>
                        <Link href="/projects/new">
                            <Button size="lg" className="h-12 px-8 shadow-xl shadow-primary/20">
                                <Plus className="mr-2 h-5 w-5" />
                                创建第一个项目
                            </Button>
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {projects.map((project) => (
                            <div key={project.id} className="h-64 animate-in slide-up" style={{ animationDelay: '50ms' }}>
                                <ProjectCard project={project} />
                            </div>
                        ))}

                        {/* New Project Placeholder Card */}
                        <Link href="/projects/new" className="block h-64 group">
                            <div className="h-full rounded-xl border-2 border-dashed border-muted-foreground/20 bg-muted/5 hover:bg-muted/10 hover:border-primary/30 hover:shadow-lg transition-all duration-300 flex flex-col items-center justify-center gap-3 text-muted-foreground hover:text-primary cursor-pointer">
                                <div className="h-12 w-12 rounded-full bg-background shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform duration-300 ring-1 ring-border">
                                    <Plus className="h-6 w-6" />
                                </div>
                                <span className="font-medium text-sm">创建新项目</span>
                            </div>
                        </Link>
                    </div>
                )}
            </main>

            {/* Footer */}
            <footer className="border-t border-border/40 mt-auto bg-background/30 backdrop-blur-sm">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="flex justify-between items-center text-xs text-muted-foreground">
                        <p>© 2024 Storia. All rights reserved.</p>
                        <div className="flex gap-4">
                            <span className="hover:text-foreground cursor-pointer transition-colors">Documentation</span>
                            <span className="hover:text-foreground cursor-pointer transition-colors">Support</span>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
}
