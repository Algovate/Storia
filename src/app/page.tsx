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
    const hasProjects = projects.length > 0;

    return (
        <DashboardToastProvider>
            <div className="relative min-h-screen bg-gradient-to-b from-background via-background to-background">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[320px] bg-gradient-to-b from-primary/10 via-background/40 to-transparent" />

                <Header showNewProject={true} />

                <main className="relative py-8 md:py-10">
                    <PageContainer maxWidth="6xl" className="relative space-y-10">
                        {/* Welcome Hero with Stats */}
                        <div className="animate-in">
                            <WelcomeHero
                                totalProjects={stats.totalProjects}
                                inProgressCount={stats.inProgressCount}
                                completedCount={stats.completedCount}
                                totalPanels={stats.totalPanels}
                                totalCharacters={stats.totalCharacters}
                            />
                        </div>

                        {/* Quick Actions + Insights */}
                        <div className="grid gap-6 lg:grid-cols-[1.6fr,1fr]">
                            <QuickActions latestProjectId={latestProjectId} />
                            <DashboardInsights stats={stats} seriesCount={series.length} />
                        </div>

                        {/* Projects Section */}
                        <section className="space-y-4">
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <p className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">制作队列</p>
                                    <h2 className="text-xl font-semibold">项目与剧集</h2>
                                </div>
                                {hasProjects && (
                                    <Link href="/projects/new">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="border-primary/40 text-primary hover:bg-primary/5"
                                        >
                                            <Plus className="mr-2 h-4 w-4" />
                                            新建项目
                                        </Button>
                                    </Link>
                                )}
                            </div>

                            {hasProjects ? (
                                <Card className="glass-card border border-white/10 shadow-lg">
                                    <CardContent className="p-0">
                                        <div className="p-6">
                                            <ProjectsList projects={projects} />
                                        </div>
                                    </CardContent>
                                </Card>
                            ) : (
                                <EmptyProjectsState />
                            )}
                        </section>

                        {/* Series Section */}
                        <section id="series-section" className="scroll-mt-24 space-y-4">
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <p className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">世界观</p>
                                    <h2 className="text-xl font-semibold">系列与设定</h2>
                                </div>
                            </div>
                            <Card className="glass-card border border-white/10 shadow-md">
                                <CardContent className="p-4 md:p-5">
                                    <SeriesListClient initialSeries={series} />
                                </CardContent>
                            </Card>
                        </section>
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

interface DashboardInsightsProps {
    stats: {
        totalProjects: number;
        inProgressCount: number;
        completedCount: number;
        totalPanels: number;
        totalCharacters: number;
    };
    seriesCount: number;
}

function DashboardInsights({ stats, seriesCount }: DashboardInsightsProps) {
    const completionRate = stats.totalProjects > 0 ? Math.round((stats.completedCount / stats.totalProjects) * 100) : 0;
    const activeRate = stats.totalProjects > 0 ? Math.round((stats.inProgressCount / stats.totalProjects) * 100) : 0;
    const averagePanels = stats.totalProjects > 0 ? Math.round(stats.totalPanels / stats.totalProjects) : 0;
    const averageCharacters = stats.totalProjects > 0 ? Math.round(stats.totalCharacters / stats.totalProjects) : 0;

    return (
        <Card className="h-full border border-white/10 bg-gradient-to-br from-primary/8 via-background to-background shadow-md">
            <CardContent className="p-5 md:p-6">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <p className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">Dashboard Pulse</p>
                        <h3 className="text-lg font-semibold">制作健康度</h3>
                        <p className="text-sm text-muted-foreground">完成率与资产覆盖的一眼概览</p>
                    </div>
                    <div className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs text-primary">
                        {seriesCount} 个系列
                    </div>
                </div>

                <div className="mt-6 space-y-3">
                    <InsightRow
                        label="完成率"
                        value={`${completionRate}%`}
                        helper={`${stats.completedCount} 个已完成`}
                        progress={completionRate}
                        accent="from-primary to-blue-500"
                    />
                    <InsightRow
                        label="进行中"
                        value={`${stats.inProgressCount} 个项目`}
                        helper={`占比 ${activeRate}%`}
                        progress={activeRate}
                        accent="from-amber-400 to-orange-500"
                    />
                    <InsightRow
                        label="资产覆盖"
                        value={`${averageCharacters} 角色 / ${averagePanels} 分镜 / 项`}
                        helper={`${stats.totalCharacters} 角色 · ${stats.totalPanels} 分镜`}
                    />
                </div>
            </CardContent>
        </Card>
    );
}

interface InsightRowProps {
    label: string;
    value: string;
    helper: string;
    progress?: number;
    accent?: string;
}

function InsightRow({ label, value, helper, progress, accent = "from-primary to-blue-500" }: InsightRowProps) {
    const width = typeof progress === "number" ? Math.min(progress, 100) : 0;

    return (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <p className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">{label}</p>
                    <p className="text-sm text-muted-foreground">{helper}</p>
                </div>
                <span className="text-base font-semibold text-foreground">{value}</span>
            </div>
            {typeof progress === "number" && (
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
                    <div
                        className={`h-full rounded-full bg-gradient-to-r ${accent}`}
                        style={{ width: `${width}%` }}
                    />
                </div>
            )}
        </div>
    );
}
