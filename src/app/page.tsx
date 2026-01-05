import Link from "next/link";
import { ProjectsList } from "@/components/project/ProjectsList";
import { DashboardToastProvider } from "./DashboardToastProvider";
import { Button, Card, CardContent } from "@/components/ui";
import { Header, PageContainer } from "@/components/layout";
import { SeriesListClient } from "@/components/series";
import { WelcomeHero, QuickActions } from "@/components/dashboard";
import { fetchDashboardData } from "@/lib/dashboard";
import { Plus, BookOpen } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
    const { projects, series, stats, latestProjectId } = await fetchDashboardData();

    return (
        <DashboardToastProvider>
            <div className="min-h-screen bg-background">
                <Header showNewProject={true} />

                <main className="py-6 md:py-8">
                    <PageContainer>
                        {/* Welcome Hero with Stats */}
                        <div className="mb-6 animate-in">
                            <WelcomeHero
                                totalProjects={stats.totalProjects}
                                inProgressCount={stats.inProgressCount}
                                completedCount={stats.completedCount}
                                totalPanels={stats.totalPanels}
                                totalCharacters={stats.totalCharacters}
                            />
                        </div>

                        {/* Quick Actions */}
                        {projects.length > 0 && (
                            <div className="mb-8">
                                <QuickActions latestProjectId={latestProjectId} />
                            </div>
                        )}

                        {/* Projects Section */}
                        <div className="mb-8">
                            {projects.length === 0 ? (
                                <EmptyProjectsState />
                            ) : (
                                <ProjectsList projects={projects} />
                            )}
                        </div>

                        {/* Series Section */}
                        <div id="series-section" className="scroll-mt-20">
                            <SeriesListClient initialSeries={series} />
                        </div>
                    </PageContainer>
                </main>
            </div>
        </DashboardToastProvider>
    );
}

/**
 * Empty state component for when there are no projects
 */
function EmptyProjectsState() {
    return (
        <Card className="border-2 border-dashed border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
            <CardContent className="py-16 md:py-24 text-center">
                <div className="mb-6 h-20 w-20 md:h-24 md:w-24 rounded-2xl gradient-primary flex items-center justify-center ring-2 ring-primary/20 mx-auto glow-sm">
                    <BookOpen className="h-10 w-10 md:h-12 md:w-12 text-white" />
                </div>
                <h2 className="text-xl md:text-2xl font-semibold mb-3">开始您的创作之旅</h2>
                <p className="text-muted-foreground mb-8 max-w-md mx-auto text-sm md:text-base leading-relaxed">
                    Storia 帮助您通过 AI 保持角色一致性，轻松创作连贯的分镜故事。
                    <br />
                    <span className="text-xs md:text-sm">现在就开始创建您的第一个项目吧。</span>
                </p>
                <Link href="/projects/new">
                    <Button size="lg" className="h-11 md:h-12 px-6 md:px-8 text-sm md:text-base gradient-primary hover:opacity-90 transition-opacity">
                        <Plus className="mr-2 h-5 w-5" />
                        创建第一个项目
                    </Button>
                </Link>
            </CardContent>
        </Card>
    );
}
